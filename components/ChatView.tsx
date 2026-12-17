"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  Flag,
  Loader2,
  RefreshCw,
  SendHorizontal,
  SkipForward,
  WifiOff,
  X,
} from "lucide-react";
import { ReportModal } from "@/components/ReportModal";
import { APP_CONFIG, CHAT_LIMITS } from "@/lib/config";
import type {
  ChatMessage,
  ChatStatus,
  Gender,
  Preference,
  ReportTranscriptEntry,
} from "@/lib/types";

interface ChatViewProps {
  status: Exclude<ChatStatus, "idle">;
  clientId: string;
  preference: Preference;
  partnerId: string | null;
  partnerGender: Gender | null;
  roomId: string | null;
  messages: ChatMessage[];
  reportableMessages: ReportTranscriptEntry[];
  isPartnerTyping: boolean;
  isConfirmingNext: boolean;
  isOnline: boolean;
  showSlowPreferencePrompt: boolean;
  errorMessage: string | null;
  onSendMessage: (text: string) => boolean;
  onNotifyTyping: () => void;
  onRequestNext: () => void;
  onForceNextChat: () => void;
  onStopChat: () => void;
  onSwitchToAnyone: () => void;
  onDismissSlowPreferencePrompt: () => void;
}

function formatMessageTime(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(timestamp));
  } catch {
    return "";
  }
}

export function ChatView({
  status,
  clientId,
  preference,
  partnerId,
  partnerGender,
  roomId,
  messages,
  reportableMessages,
  isPartnerTyping,
  isConfirmingNext,
  isOnline,
  showSlowPreferencePrompt,
  errorMessage,
  onSendMessage,
  onNotifyTyping,
  onRequestNext,
  onForceNextChat,
  onStopChat,
  onSwitchToAnyone,
  onDismissSlowPreferencePrompt,
}: ChatViewProps) {
  const [draft, setDraft] = useState("");
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [hasUnreadBelow, setHasUnreadBelow] = useState(false);
  const [waitingLineIndex, setWaitingLineIndex] = useState(0);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const isNearBottomRef = useRef(true);
  const prevMessageCountRef = useRef(0);

  const isSearchingPhase =
    status === "subscribing" ||
    status === "searching" ||
    status === "connecting_room";
  const showTranscript = status === "chatting" || status === "partner_left";
  const canReport = status === "chatting" || status === "partner_left";

  // Gently rotate waiting copy while searching
  useEffect(() => {
    if (!isSearchingPhase) {
      return;
    }

    const timer = setInterval(() => {
      setWaitingLineIndex(
        (prev) => (prev + 1) % APP_CONFIG.waitingLines.length
      );
    }, 2800);

    return () => clearInterval(timer);
  }, [isSearchingPhase]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    const container = scrollContainerRef.current;
    if (container) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior,
      });
    } else {
      bottomAnchorRef.current?.scrollIntoView({ behavior });
    }
    isNearBottomRef.current = true;
    setHasUnreadBelow(false);
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom <= 96;
    isNearBottomRef.current = nearBottom;
    if (nearBottom) {
      setHasUnreadBelow(false);
    }
  }, []);

  // Auto-focus composer when entering active `chatting` state on desktop
  useEffect(() => {
    if (status === "chatting") {
      if (
        typeof window !== "undefined" &&
        !window.matchMedia("(pointer: coarse)").matches
      ) {
        textareaRef.current?.focus();
      }
    }
  }, [status]);

  // Reset scroll tracking when messages clear (new room / search)
  useEffect(() => {
    if (messages.length === 0) {
      prevMessageCountRef.current = 0;
      isNearBottomRef.current = true;
    }
  }, [messages.length]);

  // Smart auto-scroll when new messages arrive
  useEffect(() => {
    const prevCount = prevMessageCountRef.current;
    const currentCount = messages.length;
    prevMessageCountRef.current = currentCount;

    if (currentCount === 0 || currentCount <= prevCount) {
      return;
    }

    const latest = messages[currentCount - 1];
    if (latest?.sender === "me" || isNearBottomRef.current) {
      requestAnimationFrame(() => {
        scrollToBottom(currentCount === 1 ? "instant" : "smooth");
      });
    } else {
      queueMicrotask(() => {
        setHasUnreadBelow(true);
      });
    }
  }, [messages, scrollToBottom]);

  // Keep typing bubble visible if user is already at the bottom
  useEffect(() => {
    if (isPartnerTyping && isNearBottomRef.current) {
      requestAnimationFrame(() => {
        scrollToBottom("smooth");
      });
    }
  }, [isPartnerTyping, scrollToBottom]);

  // Escape triggers Next (with double-confirm when chatting), unless Report modal is open
  useEffect(() => {
    if (isReportOpen) return;

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onRequestNext();
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => {
      window.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [isReportOpen, onRequestNext]);

  const resizeTextarea = useCallback((el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, []);

  const handleDraftChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const nextValue = e.target.value.slice(0, CHAT_LIMITS.maxMessageLength);
    setDraft(nextValue);
    resizeTextarea(e.target);
    if (nextValue.trim().length > 0) {
      onNotifyTyping();
    }
  };

  const submitCurrentDraft = () => {
    if (status !== "chatting") return;
    const sent = onSendMessage(draft);
    if (sent) {
      setDraft("");
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
        textareaRef.current.focus();
      }
    }
  };

  const handleComposerKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) {
      return;
    }

    const isCoarsePointer =
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches;

    if (!isCoarsePointer) {
      e.preventDefault();
      submitCurrentDraft();
    }
  };

  const charCount = draft.length;
  const showCharCounter = charCount > CHAT_LIMITS.charCounterThreshold;

  return (
    <div className="h-dvh overflow-hidden flex flex-col text-[#12241B]">
      {/* Offline Banner */}
      {!isOnline && (
        <div
          role="status"
          className="shrink-0 flex items-center justify-center gap-2 bg-amber-50 border-b border-amber-200 px-4 py-1.5 text-xs font-medium text-amber-900"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Connection dropped — waiting to reconnect...</span>
        </div>
      )}

      {/* Translucent White Top Bar */}
      <header className="shrink-0 flex items-center justify-between gap-2 border-b border-[#E1E5DA] bg-white/95 backdrop-blur-sm px-3 sm:px-6 py-2.5">
        {/* Left: Live Status Dot & Partner Badge */}
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              status === "chatting"
                ? "bg-[#0C5234] ring-4 ring-[#E2F4EA]"
                : isSearchingPhase
                  ? "bg-[#C49A32] animate-pulse"
                  : status === "error"
                    ? "bg-[#9D174D]"
                    : "bg-[#94A39B]"
            }`}
            aria-hidden="true"
          />

          {showTranscript && partnerGender ? (
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  partnerGender === "male"
                    ? "border-[#BDD9E8] bg-[#E7F2F8] text-[#155E75]"
                    : partnerGender === "female"
                      ? "border-[#F3CBD6] bg-[#FDF0F3] text-[#9D174D]"
                      : "border-[#C7E5D4] bg-[#E2F4EA] text-[#0B5233]"
                }`}
              >
                {partnerGender === "male"
                  ? "Stranger · Male"
                  : partnerGender === "female"
                    ? "Stranger · Female"
                    : "Stranger"}
              </span>
              {status === "partner_left" && (
                <span className="hidden sm:inline text-xs text-[#52645B]">
                  Left the room
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="font-serif text-base font-bold text-[#12241B] truncate">
                {APP_CONFIG.brandName}
              </span>
              {isSearchingPhase && (
                <span className="hidden sm:inline text-xs text-[#52645B]">
                  · Finding someone...
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right: Report, Leave, Next Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {canReport && (
            <button
              type="button"
              onClick={() => setIsReportOpen(true)}
              title="Report conversation"
              aria-label="Report conversation"
              className="inline-flex items-center justify-center rounded-xl border border-[#E1E5DA] bg-white hover:bg-[#FDF0F3] hover:border-[#F3CBD6] hover:text-[#9D174D] p-2 text-[#52645B] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9D174D]"
            >
              <Flag className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onStopChat}
            title="Return to lobby"
            className="inline-flex items-center rounded-xl border border-[#E1E5DA] bg-white hover:bg-[#F2F4EE] px-3 py-1.5 text-xs font-medium text-[#12241B] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234]"
          >
            Leave
          </button>

          {!isSearchingPhase && (
            <button
              type="button"
              onClick={onRequestNext}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-offset-white ${
                isConfirmingNext
                  ? "bg-[#C49A32] hover:bg-[#AD8628] focus-visible:ring-[#C49A32]"
                  : "bg-[#0C5234] hover:bg-[#083C26] focus-visible:ring-[#0C5234]"
              }`}
            >
              {status === "error" ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </>
              ) : (
                <>
                  <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isConfirmingNext
                      ? "Confirm?"
                      : status === "partner_left"
                        ? "New Chat"
                        : "Next"}
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      </header>

      {/* Main Chat Canvas */}
      <div className="relative flex-1 min-h-0 flex flex-col">
        {isSearchingPhase && (
          <div className="flex-1 flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl border border-[#E1E5DA] bg-white p-7 text-center shadow-[0_6px_28px_rgba(10,62,40,0.06)]">
              <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-[#E2F4EA] text-[#0C5234]">
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              </div>

              <h2 className="font-serif text-xl font-semibold text-[#12241B]">
                {status === "connecting_room"
                  ? "Found someone — opening room..."
                  : APP_CONFIG.waitingLines[waitingLineIndex]}
              </h2>

              <p className="mt-1.5 text-xs text-[#52645B]">
                Looking for:{" "}
                <span className="font-semibold text-[#12241B]">
                  {preference === "any"
                    ? "Anyone on campus"
                    : preference === "male"
                      ? "Male"
                      : "Female"}
                </span>
              </p>

              {/* Subtle 12s Slow Preference Fallback */}
              {showSlowPreferencePrompt && preference !== "any" && (
                <div className="mt-5 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-[#C7E5D4] bg-[#F2F8F4] pl-3.5 pr-2 py-1.5 text-xs text-[#12241B]">
                  <span>Quiet right now?</span>
                  <button
                    type="button"
                    onClick={onSwitchToAnyone}
                    className="rounded-full bg-[#0C5234] hover:bg-[#083C26] px-2.5 py-0.5 text-xs font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234]"
                  >
                    Switch to Anyone
                  </button>
                  <button
                    type="button"
                    onClick={onDismissSlowPreferencePrompt}
                    aria-label="Dismiss suggestion"
                    className="rounded-full p-0.5 text-[#52645B] hover:bg-[#E2F4EA] hover:text-[#12241B] transition-colors cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              <div className="mt-6">
                <button
                  type="button"
                  onClick={onStopChat}
                  className="rounded-xl border border-[#E1E5DA] bg-[#F7F8F3] hover:bg-[#EFEFE8] px-4 py-2 text-xs font-medium text-[#12241B] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234]"
                >
                  Back to lobby
                </button>
              </div>
            </div>
          </div>
        )}

        {status === "error" && (
          <div className="flex-1 flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl border border-[#E1E5DA] bg-white p-7 text-center shadow-[0_6px_28px_rgba(10,62,40,0.06)]">
              <h2 className="font-serif text-xl font-semibold text-[#12241B]">
                {errorMessage ?? "Couldn't connect — tap to retry"}
              </h2>
              <p className="mt-2 text-xs text-[#52645B] leading-relaxed">
                Nothing was saved. Try matching again whenever you&apos;re
                ready.
              </p>
              <div className="mt-5 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onRequestNext}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C5234] hover:bg-[#083C26] px-4 py-2.5 text-xs font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Try again</span>
                </button>
                <button
                  type="button"
                  onClick={onStopChat}
                  className="rounded-xl border border-[#E1E5DA] bg-white hover:bg-[#F2F4EE] px-4 py-2.5 text-xs font-medium text-[#12241B] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234]"
                >
                  Lobby
                </button>
              </div>
            </div>
          </div>
        )}

        {showTranscript && (
          <>
            <div
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto px-3 sm:px-6 py-5"
            >
              <div className="mx-auto w-full max-w-2xl space-y-3">
                {/* Quiet Editorial Conversation Header */}
                <div className="mb-5 pb-3 border-b border-[#E1E5DA]/80 text-center">
                  <p className="font-serif italic text-sm text-[#0C5234]">
                    Connected with a random stranger
                    {partnerGender === "male"
                      ? " (Male)"
                      : partnerGender === "female"
                        ? " (Female)"
                        : ""}
                    . Say hello!
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#52645B]">
                    Messages live only in this tab · Press{" "}
                    <kbd className="rounded border border-[#E1E5DA] bg-white px-1 py-0.5 font-mono text-[10px] text-[#12241B]">
                      Esc
                    </kbd>{" "}
                    twice to skip
                  </p>
                </div>

                {/* Plain-text Message Bubbles (strictly JSX text, zero dangerouslySetInnerHTML) */}
                {messages.map((msg) => {
                  const isMe = msg.sender === "me";
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        isMe ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`max-w-[84%] sm:max-w-[74%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                          isMe
                            ? "rounded-br-sm bg-[#0D5536] text-white shadow-[0_2px_10px_rgba(12,82,52,0.14)]"
                            : "rounded-bl-sm border border-[#E1E5DA] bg-white text-[#12241B] shadow-[0_2px_10px_rgba(10,62,40,0.04)]"
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">
                          {msg.text}
                        </p>
                      </div>
                      <span className="mt-1 px-1 text-[10px] text-[#52645B] select-none">
                        {isMe ? "You" : "Stranger"} ·{" "}
                        {formatMessageTime(msg.timestamp)}
                      </span>
                    </div>
                  );
                })}

                {/* Bouncy Emerald & Gold Typing Indicator Pill */}
                {isPartnerTyping && status === "chatting" && (
                  <div
                    className="flex items-start"
                    aria-live="polite"
                    aria-label="Stranger is typing"
                  >
                    <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-[#E1E5DA] bg-white px-3.5 py-3 shadow-[0_2px_10px_rgba(10,62,40,0.04)]">
                      <span className="typing-dot-1 h-1.5 w-1.5 rounded-full bg-[#0C5234]" />
                      <span className="typing-dot-2 h-1.5 w-1.5 rounded-full bg-[#C49A32]" />
                      <span className="typing-dot-3 h-1.5 w-1.5 rounded-full bg-[#0C5234]" />
                    </div>
                  </div>
                )}

                {/* Partner Disconnected Card */}
                {status === "partner_left" && (
                  <div
                    role="status"
                    className="mt-6 rounded-2xl border border-[#E1E5DA] bg-white p-5 text-center shadow-[0_6px_28px_rgba(10,62,40,0.06)]"
                  >
                    <p className="font-serif text-base font-semibold text-[#12241B]">
                      Stranger stepped out of the chat.
                    </p>
                    <p className="mt-1 text-xs text-[#52645B]">
                      Start a new chat whenever you&apos;re ready — this thread
                      will clear automatically.
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={onRequestNext}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C5234] hover:bg-[#083C26] px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234]"
                      >
                        <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>New Chat</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsReportOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#E1E5DA] bg-[#F7F8F3] hover:bg-[#FDF0F3] hover:border-[#F3CBD6] hover:text-[#9D174D] px-3.5 py-2 text-xs font-medium text-[#52645B] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9D174D]"
                      >
                        <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Report</span>
                      </button>
                    </div>
                  </div>
                )}

                <div ref={bottomAnchorRef} className="h-1" />
              </div>
            </div>

            {/* Unread Jump Pill when Scrolled Up */}
            {hasUnreadBelow && (
              <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
                <button
                  type="button"
                  onClick={() => scrollToBottom("smooth")}
                  className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-[#0C5234] hover:bg-[#083C26] px-3.5 py-1.5 text-xs font-semibold text-white shadow-md transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234]"
                >
                  <span>New message</span>
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Clean White Mobile-Safe Composer Bar */}
      {showTranscript && (
        <div className="shrink-0 border-t border-[#E1E5DA] bg-white/95 backdrop-blur-sm px-3 sm:px-6 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto w-full max-w-2xl">
            <div className="flex items-end gap-2">
              <div className="relative flex-1">
                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={draft}
                  onChange={handleDraftChange}
                  onKeyDown={handleComposerKeyDown}
                  disabled={status !== "chatting"}
                  maxLength={CHAT_LIMITS.maxMessageLength}
                  placeholder={
                    status === "chatting"
                      ? "Write a message..."
                      : "Conversation ended — tap New Chat above"
                  }
                  aria-label="Chat message"
                  className="block w-full max-h-[120px] resize-none rounded-xl border border-[#E1E5DA] bg-[#F7F8F3] focus:bg-white px-3.5 py-2.5 text-sm text-[#12241B] placeholder:text-[#52645B]/75 disabled:opacity-55 disabled:cursor-not-allowed focus:border-[#0C5234] focus:outline-none focus:ring-1 focus:ring-[#0C5234] transition-colors"
                />
              </div>

              <button
                type="button"
                onClick={submitCurrentDraft}
                disabled={status !== "chatting" || draft.trim().length === 0}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0C5234] hover:bg-[#083C26] disabled:bg-[#EAEDE4] disabled:text-[#8B9B92] disabled:cursor-not-allowed text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234]"
              >
                <SendHorizontal className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {showCharCounter && (
              <div className="mt-1 flex justify-end">
                <span
                  aria-live="polite"
                  className={`text-[11px] font-mono ${
                    charCount >= CHAT_LIMITS.maxMessageLength
                      ? "text-[#9D174D] font-semibold"
                      : charCount >= 950
                        ? "text-[#9A7418]"
                        : "text-[#52645B]"
                  }`}
                >
                  {charCount}/{CHAT_LIMITS.maxMessageLength}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Report Modal */}
      <ReportModal
        isOpen={isReportOpen}
        reporterId={clientId}
        reportedId={partnerId}
        roomId={roomId}
        messages={reportableMessages}
        onClose={() => setIsReportOpen(false)}
        onLeaveAfterReport={() => {
          setDraft("");
          onForceNextChat();
        }}
      />
    </div>
  );
}
