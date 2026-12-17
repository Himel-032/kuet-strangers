"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  Flag,
  Loader2,
  RefreshCw,
  SendHorizontal,
  SkipForward,
  Sparkles,
  Square,
  Users,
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

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const isNearBottomRef = useRef(true);
  const prevMessageCountRef = useRef(0);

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

    // Enter sends on desktop; Shift+Enter inserts newline. On touch devices, Enter inserts newline.
    const isCoarsePointer =
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches;

    if (!isCoarsePointer) {
      e.preventDefault();
      submitCurrentDraft();
    }
  };

  const canReport = status === "chatting" || status === "partner_left";
  const isSearchingPhase =
    status === "subscribing" ||
    status === "searching" ||
    status === "connecting_room";
  const showTranscript = status === "chatting" || status === "partner_left";

  const charCount = draft.length;
  const showCharCounter = charCount > CHAT_LIMITS.charCounterThreshold;

  return (
    <div className="h-dvh overflow-hidden flex flex-col bg-[#0B1020] text-slate-100">
      {/* Offline Banner */}
      {!isOnline && (
        <div
          role="status"
          className="shrink-0 flex items-center justify-center gap-2 bg-amber-500/15 border-b border-amber-400/25 px-4 py-1.5 text-xs font-medium text-amber-200"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Connection lost — waiting for network to come back online</span>
        </div>
      )}

      {/* Slim Top Navigation Bar */}
      <header className="shrink-0 flex items-center justify-between gap-2 border-b border-slate-800/90 bg-[#0F172A]/95 px-3 sm:px-5 py-2.5">
        {/* Left: Status Dot & Partner Gender Badge */}
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              status === "chatting"
                ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]"
                : isSearchingPhase
                  ? "bg-amber-400 animate-pulse"
                  : status === "error"
                    ? "bg-rose-400"
                    : "bg-slate-500"
            }`}
            aria-hidden="true"
          />

          {showTranscript && partnerGender ? (
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  partnerGender === "male"
                    ? "border-sky-400/35 bg-sky-500/15 text-sky-200"
                    : partnerGender === "female"
                      ? "border-rose-400/35 bg-rose-500/15 text-rose-200"
                      : "border-slate-700 bg-slate-800/80 text-slate-200"
                }`}
              >
                <span>
                  {partnerGender === "male"
                    ? "Stranger · Male"
                    : partnerGender === "female"
                      ? "Stranger · Female"
                      : "Stranger"}
                </span>
              </span>
              {status === "partner_left" && (
                <span className="hidden sm:inline text-xs text-slate-400">
                  Disconnected
                </span>
              )}
            </div>
          ) : (
            <span className="truncate text-xs sm:text-sm font-semibold text-slate-200">
              {status === "subscribing"
                ? "Connecting relay..."
                : status === "searching"
                  ? "Finding stranger..."
                  : status === "connecting_room"
                    ? "Joining room..."
                    : APP_CONFIG.brandName}
            </span>
          )}
        </div>

        {/* Right: Report, Stop, Next Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {canReport && (
            <button
              type="button"
              onClick={() => setIsReportOpen(true)}
              title="Report stranger"
              aria-label="Report stranger"
              className="inline-flex items-center justify-center rounded-xl border border-slate-800 bg-[#0B1020]/70 hover:bg-rose-500/15 hover:border-rose-400/40 hover:text-rose-200 p-2 text-slate-400 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
            >
              <Flag className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onStopChat}
            title="Stop and return home"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0B1020]/70 hover:bg-slate-800 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          >
            <Square className="h-3 w-3 fill-current" aria-hidden="true" />
            <span>Stop</span>
          </button>

          {!isSearchingPhase && (
            <button
              type="button"
              onClick={onRequestNext}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 sm:px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-offset-[#0F172A] ${
                isConfirmingNext
                  ? "bg-amber-500 hover:bg-amber-400 text-slate-950 focus-visible:ring-amber-300"
                  : "bg-indigo-600 hover:bg-indigo-500 text-white focus-visible:ring-indigo-400"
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

      {/* Main Content Area */}
      <div className="relative flex-1 min-h-0 flex flex-col">
        {isSearchingPhase && (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className="relative mb-5 flex h-16 w-16 items-center justify-center">
              <span
                className="absolute inset-0 rounded-full bg-indigo-500/20 animate-ping"
                aria-hidden="true"
              />
              <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-indigo-400/30 bg-[#0F172A] text-indigo-300 shadow-lg">
                <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
              </div>
            </div>

            <h2 className="text-base sm:text-lg font-semibold text-slate-100">
              {status === "subscribing"
                ? "Opening anonymous signal channel..."
                : status === "connecting_room"
                  ? "Match found! Verifying handshake..."
                  : "Looking for a campus stranger..."}
            </h2>

            <p className="mt-1.5 text-xs text-slate-400">
              Matching preference:{" "}
              <span className="font-medium text-slate-200">
                {preference === "any"
                  ? "Anyone"
                  : preference === "male"
                    ? "Male"
                    : "Female"}
              </span>
            </p>

            {/* Non-intrusive 12s Slow Preference Fallback Pill */}
            {showSlowPreferencePrompt && preference !== "any" && (
              <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-indigo-400/35 bg-indigo-500/10 pl-3.5 pr-2 py-1.5 text-xs text-indigo-100 shadow-lg">
                <Users
                  className="h-3.5 w-3.5 text-indigo-300 shrink-0"
                  aria-hidden="true"
                />
                <span>Quiet right now?</span>
                <button
                  type="button"
                  onClick={onSwitchToAnyone}
                  className="rounded-full bg-indigo-500 hover:bg-indigo-400 px-2.5 py-0.5 text-xs font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
                >
                  Switch to Anyone
                </button>
                <button
                  type="button"
                  onClick={onDismissSlowPreferencePrompt}
                  aria-label="Dismiss suggestion"
                  className="rounded-full p-0.5 text-indigo-300 hover:bg-indigo-500/20 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onStopChat}
              className="mt-7 rounded-xl border border-slate-800 bg-[#0F172A] hover:bg-slate-800/80 px-4 py-2 text-xs font-medium text-slate-300 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
            >
              Cancel Search
            </button>
          </div>
        )}

        {status === "error" && (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-400/30 bg-rose-500/10 text-rose-300">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="text-base font-semibold text-slate-100">
              {errorMessage ?? "Couldn't connect — tap to retry"}
            </h2>
            <p className="mt-1.5 max-w-xs text-xs text-slate-400 leading-relaxed">
              No chat data was stored. Tap retry to start a fresh matchmaking
              attempt.
            </p>
            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={onRequestNext}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-xs font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tap to Retry</span>
              </button>
              <button
                type="button"
                onClick={onStopChat}
                className="rounded-xl border border-slate-800 bg-[#0F172A] hover:bg-slate-800 px-4 py-2.5 text-xs font-medium text-slate-300 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              >
                Back Home
              </button>
            </div>
          </div>
        )}

        {showTranscript && (
          <>
            <div
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto px-3 sm:px-5 py-4"
            >
              <div className="mx-auto w-full max-w-2xl space-y-3">
                {/* Ephemeral Connection Banner */}
                <div className="mb-4 rounded-xl border border-slate-800/80 bg-[#0F172A]/70 px-3.5 py-2.5 text-center">
                  <p className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-300">
                    <Sparkles
                      className="h-3.5 w-3.5 text-indigo-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      You&apos;re chatting with a random campus stranger
                      {partnerGender === "male"
                        ? " (Male)"
                        : partnerGender === "female"
                          ? " (Female)"
                          : ""}
                      . Say hi!
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Messages live only in memory and vanish when you leave.
                    Press <kbd className="rounded bg-slate-800 px-1 py-0.5 font-mono text-[10px] text-slate-300">Esc</kbd> twice to skip.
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
                        className={`max-w-[84%] sm:max-w-[74%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-xs ${
                          isMe
                            ? "rounded-br-sm bg-indigo-600 text-white"
                            : "rounded-bl-sm border border-slate-800 bg-[#131C31] text-slate-100"
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">
                          {msg.text}
                        </p>
                      </div>
                      <span className="mt-1 px-1 text-[10px] text-slate-500 select-none">
                        {isMe ? "You" : "Stranger"} ·{" "}
                        {formatMessageTime(msg.timestamp)}
                      </span>
                    </div>
                  );
                })}

                {/* Partner Typing Indicator */}
                {isPartnerTyping && status === "chatting" && (
                  <div
                    className="flex items-start"
                    aria-live="polite"
                    aria-label="Stranger is typing"
                  >
                    <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-slate-800 bg-[#131C31] px-3.5 py-3">
                      <span className="typing-dot-1 h-1.5 w-1.5 rounded-full bg-slate-400" />
                      <span className="typing-dot-2 h-1.5 w-1.5 rounded-full bg-slate-400" />
                      <span className="typing-dot-3 h-1.5 w-1.5 rounded-full bg-slate-400" />
                    </div>
                  </div>
                )}

                {/* Partner Disconnected Card */}
                {status === "partner_left" && (
                  <div
                    role="status"
                    className="mt-5 rounded-2xl border border-slate-800 bg-[#0F172A] p-4 text-center shadow-lg"
                  >
                    <p className="text-sm font-semibold text-slate-200">
                      Stranger has left the chat.
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Start a new chat to clear this transcript and meet someone
                      else.
                    </p>
                    <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={onRequestNext}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                      >
                        <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>New Chat</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsReportOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/60 hover:bg-rose-500/15 hover:border-rose-400/40 hover:text-rose-200 px-3.5 py-2 text-xs font-medium text-slate-300 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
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
                  className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-indigo-400/40 bg-indigo-600/95 hover:bg-indigo-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
                >
                  <span>New message</span>
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Mobile-Safe Composer Bar */}
      {showTranscript && (
        <div className="shrink-0 border-t border-slate-800/90 bg-[#0F172A] px-3 sm:px-5 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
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
                      ? "Type a message..."
                      : "Chat ended — tap New Chat to continue"
                  }
                  aria-label="Chat message"
                  className="block w-full max-h-[120px] resize-none rounded-xl border border-slate-800 bg-[#0B1020] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 disabled:opacity-50 disabled:cursor-not-allowed focus:border-indigo-400/60 focus:outline-none focus:ring-1 focus:ring-indigo-400/60"
                />
              </div>

              <button
                type="button"
                onClick={submitCurrentDraft}
                disabled={status !== "chatting" || draft.trim().length === 0}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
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
                      ? "text-rose-400 font-semibold"
                      : charCount >= 950
                        ? "text-amber-300"
                        : "text-slate-400"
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
