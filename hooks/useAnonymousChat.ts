"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { CHAT_LIMITS, SESSION_STORAGE_KEY } from "@/lib/config";
import { EnvConfigurationError, isBrowserEnvConfigured } from "@/lib/env";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import type {
  ChatMessage,
  ChatStatus,
  EphemeralSession,
  Gender,
  MatchApiResponse,
  Preference,
  ReportTranscriptEntry,
} from "@/lib/types";
import {
  genderSchema,
  preferenceSchema,
  roomHandshakePayloadSchema,
  roomMessagePayloadSchema,
  roomPeerEventPayloadSchema,
  signalMatchedPayloadSchema,
  uuidSchema,
} from "@/lib/validation";

function generateUuidV4(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  // RFC 4122 v4 fallback using Web Crypto CSPRNG (works even on LAN HTTP mobile testing)
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    ""
  );
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

// -----------------------------------------------------------------------------
// SSR-safe sessionStorage store (strictly per-tab, zero localStorage/cookies)
// -----------------------------------------------------------------------------
const SERVER_SESSION_SNAPSHOT: EphemeralSession = {
  clientId: "",
  gender: "unspecified",
  preference: "any",
  campusVerified: false,
};

let cachedSessionSnapshot: EphemeralSession | null = null;
const sessionListeners = new Set<() => void>();

function readOrInitSessionFromStorage(): EphemeralSession {
  if (typeof window === "undefined") {
    return SERVER_SESSION_SNAPSHOT;
  }

  if (cachedSessionSnapshot) {
    return cachedSessionSnapshot;
  }

  let clientId = "";
  let gender: Gender = "unspecified";
  let preference: Preference = "any";
  let campusVerified = false;

  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const idCheck = uuidSchema.safeParse(parsed.clientId);
      if (idCheck.success) {
        clientId = idCheck.data;
      }
      const genderCheck = genderSchema.safeParse(parsed.gender);
      if (genderCheck.success) {
        gender = genderCheck.data;
      }
      const prefCheck = preferenceSchema.safeParse(parsed.preference);
      if (prefCheck.success) {
        preference = prefCheck.data;
      }
      if (typeof parsed.campusVerified === "boolean") {
        campusVerified = parsed.campusVerified;
      }
    }
  } catch {
    // Ignore corrupted sessionStorage entries and regenerate cleanly
  }

  if (!clientId) {
    clientId = generateUuidV4();
  }

  const nextSnapshot: EphemeralSession = {
    clientId,
    gender,
    preference,
    campusVerified,
  };

  cachedSessionSnapshot = nextSnapshot;

  try {
    window.sessionStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify(nextSnapshot)
    );
  } catch {
    // Ignore private-mode storage quota errors; keep in-memory tab snapshot
  }

  return nextSnapshot;
}

function updateSessionStore(
  patch: Partial<
    Pick<EphemeralSession, "gender" | "preference" | "campusVerified">
  >
): EphemeralSession {
  const current = readOrInitSessionFromStorage();
  const nextGender = patch.gender !== undefined ? patch.gender : current.gender;
  const nextPreference =
    patch.preference !== undefined ? patch.preference : current.preference;
  const nextVerified =
    patch.campusVerified !== undefined
      ? patch.campusVerified
      : current.campusVerified;

  if (
    current.gender === nextGender &&
    current.preference === nextPreference &&
    current.campusVerified === nextVerified
  ) {
    return current;
  }

  const updated: EphemeralSession = {
    clientId: current.clientId || generateUuidV4(),
    gender: nextGender,
    preference: nextPreference,
    campusVerified: nextVerified,
  };

  cachedSessionSnapshot = updated;

  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify(updated)
      );
    } catch {
      // Ignore storage write errors
    }
  }

  for (const listener of sessionListeners) {
    listener();
  }

  return updated;
}

function subscribeSessionStore(listener: () => void): () => void {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

function getServerSessionSnapshot(): EphemeralSession {
  return SERVER_SESSION_SNAPSHOT;
}

// -----------------------------------------------------------------------------
// SSR-safe online/offline network store
// -----------------------------------------------------------------------------
function subscribeNetworkStore(listener: () => void): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

function getClientNetworkSnapshot(): boolean {
  return typeof navigator !== "undefined" ? navigator.onLine : true;
}

function getServerNetworkSnapshot(): boolean {
  return true;
}

// -----------------------------------------------------------------------------
// Hook Interface
// -----------------------------------------------------------------------------
export interface UseAnonymousChatResult {
  status: ChatStatus;
  clientId: string;
  gender: Gender;
  preference: Preference;
  campusVerified: boolean;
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
  setGender: (gender: Gender) => void;
  setPreference: (preference: Preference) => void;
  markCampusVerified: () => void;
  startChat: () => void;
  requestNext: () => void;
  forceNextChat: () => void;
  stopChat: () => void;
  sendMessage: (text: string) => boolean;
  notifyTyping: () => void;
  switchToAnyone: () => void;
  dismissSlowPreferencePrompt: () => void;
}

export function useAnonymousChat(): UseAnonymousChatResult {
  const session = useSyncExternalStore(
    subscribeSessionStore,
    readOrInitSessionFromStorage,
    getServerSessionSnapshot
  );

  const isOnline = useSyncExternalStore(
    subscribeNetworkStore,
    getClientNetworkSnapshot,
    getServerNetworkSnapshot
  );

  const [status, setStatusState] = useState<ChatStatus>("idle");
  const [partnerId, setPartnerId] = useState<string | null>(null);
  const [partnerGender, setPartnerGender] = useState<Gender | null>(null);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isPartnerTyping, setIsPartnerTyping] = useState(false);
  const [isConfirmingNext, setIsConfirmingNext] = useState(false);
  const [showSlowPreferencePrompt, setShowSlowPreferencePrompt] =
    useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Mirror critical state in refs for synchronous lifecycle & event callbacks
  const statusRef = useRef<ChatStatus>("idle");
  const sessionRef = useRef<EphemeralSession>(session);
  const partnerIdRef = useRef<string | null>(null);
  const lastPartnerIdRef = useRef<string | null>(null);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    partnerIdRef.current = partnerId;
  }, [partnerId]);

  const setStatus = useCallback((next: ChatStatus) => {
    statusRef.current = next;
    setStatusState(next);
  }, []);

  // Protocol guards & connection budget (strictly <= 1 RealtimeChannel per tab)
  const attemptIdRef = useRef(0);
  const activeChannelRef = useRef<RealtimeChannel | null>(null);
  const channelCleanupChainRef = useRef<Promise<void>>(Promise.resolve());
  const abortControllerRef = useRef<AbortController | null>(null);
  const hasEnteredRoomRef = useRef(false);
  const handshakeConfirmedRef = useRef(false);
  const heartbeatInFlightRef = useRef(false);
  const silentRetryCountRef = useRef(0);
  const serverRetryCountRef = useRef(0);
  const lastSentAtRef = useRef(0);
  const lastTypingSentAtRef = useRef(0);

  // All timer refs (cleaned deterministically on every transition & unmount)
  const subscribeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const heartbeatIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null
  );
  const alreadyMatchedGraceTimerRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  const readyRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handshakeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const partnerTypingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const nextConfirmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const transitionDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const slowPreferenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const clearProtocolTimersAndAbort = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    heartbeatInFlightRef.current = false;

    if (subscribeTimeoutRef.current) {
      clearTimeout(subscribeTimeoutRef.current);
      subscribeTimeoutRef.current = null;
    }
    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
      heartbeatIntervalRef.current = null;
    }
    if (alreadyMatchedGraceTimerRef.current) {
      clearTimeout(alreadyMatchedGraceTimerRef.current);
      alreadyMatchedGraceTimerRef.current = null;
    }
    if (readyRetryTimerRef.current) {
      clearTimeout(readyRetryTimerRef.current);
      readyRetryTimerRef.current = null;
    }
    if (handshakeTimeoutRef.current) {
      clearTimeout(handshakeTimeoutRef.current);
      handshakeTimeoutRef.current = null;
    }
    if (partnerTypingTimerRef.current) {
      clearTimeout(partnerTypingTimerRef.current);
      partnerTypingTimerRef.current = null;
    }
    if (nextConfirmTimerRef.current) {
      clearTimeout(nextConfirmTimerRef.current);
      nextConfirmTimerRef.current = null;
    }
    if (transitionDelayTimerRef.current) {
      clearTimeout(transitionDelayTimerRef.current);
      transitionDelayTimerRef.current = null;
    }
    if (slowPreferenceTimerRef.current) {
      clearTimeout(slowPreferenceTimerRef.current);
      slowPreferenceTimerRef.current = null;
    }
  }, []);

  /**
   * Releases the currently active Supabase Realtime channel (optionally flushing a
   * `leave` broadcast first) and serializes cleanup so <= 1 channel ever exists.
   */
  const releaseActiveChannel = useCallback(
    async (opts?: { sendLeaveFrom?: string }) => {
      const channel = activeChannelRef.current;
      activeChannelRef.current = null;

      if (!channel) {
        await channelCleanupChainRef.current;
        return;
      }

      const task = channelCleanupChainRef.current.then(async () => {
        if (opts?.sendLeaveFrom) {
          try {
            await Promise.race([
              channel.send({
                type: "broadcast",
                event: "leave",
                payload: { senderId: opts.sendLeaveFrom },
              }),
              new Promise((resolve) => setTimeout(resolve, 250)),
            ]);
          } catch {
            // Best-effort leave broadcast
          }
        }

        try {
          if (isBrowserEnvConfigured()) {
            const supabase = getSupabaseBrowser();
            await supabase.removeChannel(channel);
          }
        } catch {
          // Ignore teardown errors when offline
        }
      });

      channelCleanupChainRef.current = task;
      await task;
    },
    []
  );

  const leavePromiseRef = useRef<Promise<void>>(Promise.resolve());

  const sendLeaveQueueRequest = useCallback((clientId: string) => {
    if (!clientId) return;
    const req = fetch("/api/leave", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId }),
      keepalive: true,
    })
      .then(() => undefined)
      .catch(() => undefined);
    leavePromiseRef.current = req;
  }, []);

  const subscribeChannelWithTimeout = useCallback(
    (channel: RealtimeChannel, attemptId: number): Promise<void> => {
      return new Promise<void>((resolve, reject) => {
        let settled = false;

        if (subscribeTimeoutRef.current) {
          clearTimeout(subscribeTimeoutRef.current);
        }

        subscribeTimeoutRef.current = setTimeout(() => {
          if (settled) return;
          settled = true;
          subscribeTimeoutRef.current = null;
          reject(new Error("Realtime subscription timed out."));
        }, CHAT_LIMITS.subscribeTimeoutMs);

        channel.subscribe((subStatus, err) => {
          if (settled || attemptId !== attemptIdRef.current) {
            return;
          }

          if (subStatus === "SUBSCRIBED") {
            settled = true;
            if (subscribeTimeoutRef.current) {
              clearTimeout(subscribeTimeoutRef.current);
              subscribeTimeoutRef.current = null;
            }
            resolve();
          } else if (
            subStatus === "CHANNEL_ERROR" ||
            subStatus === "TIMED_OUT" ||
            subStatus === "CLOSED"
          ) {
            settled = true;
            if (subscribeTimeoutRef.current) {
              clearTimeout(subscribeTimeoutRef.current);
              subscribeTimeoutRef.current = null;
            }
            reject(err ?? new Error(`Channel status: ${subStatus}`));
          }
        });
      });
    },
    []
  );

  // Ref holder so mutually recursive matchmaking & ghost-retry callbacks stay lint-clean
  const beginMatchmakingRef = useRef<
    (options?: {
      resetSilentRetries?: boolean;
      overridePreference?: Preference;
      delayMs?: number;
      sendRoomLeave?: boolean;
    }) => Promise<void>
  >(async () => undefined);

  const handleGhostMatchOrRoomFailure = useCallback(
    async (attemptId: number) => {
      if (attemptId !== attemptIdRef.current) return;

      clearProtocolTimersAndAbort();
      await releaseActiveChannel();

      if (attemptId !== attemptIdRef.current) return;

      if (silentRetryCountRef.current < CHAT_LIMITS.maxSilentRetries) {
        silentRetryCountRef.current += 1;
        void beginMatchmakingRef.current({
          resetSilentRetries: false,
          delayMs: 200,
        });
      } else {
        silentRetryCountRef.current = 0;
        setRoomId(null);
        setPartnerId(null);
        setPartnerGender(null);
        setErrorMessage("Couldn't connect — tap to retry");
        setStatus("error");
      }
    },
    [clearProtocolTimersAndAbort, releaseActiveChannel, setStatus]
  );

  const enterMatchedRoom = useCallback(
    async (
      attemptId: number,
      matchedRoomId: string,
      matchedPartnerId: string,
      matchedPartnerGender: Gender,
      selfClientId: string,
      selfGender: Gender
    ) => {
      if (attemptId !== attemptIdRef.current || hasEnteredRoomRef.current) {
        return;
      }

      hasEnteredRoomRef.current = true;
      handshakeConfirmedRef.current = false;
      serverRetryCountRef.current = 0;

      // Stop queue timers/requests before transitioning to the room channel
      clearProtocolTimersAndAbort();
      setShowSlowPreferencePrompt(false);

      lastPartnerIdRef.current = matchedPartnerId;
      setRoomId(matchedRoomId);
      setPartnerId(matchedPartnerId);
      setPartnerGender(matchedPartnerGender);
      setMessages([]);
      setIsPartnerTyping(false);
      setIsConfirmingNext(false);
      setStatus("connecting_room");

      // Connection budget rule: ALWAYS remove signalChannel before subscribing to room:<roomId>
      await releaseActiveChannel();

      if (attemptId !== attemptIdRef.current) {
        return;
      }

      let supabase;
      try {
        supabase = getSupabaseBrowser();
      } catch {
        setErrorMessage("Configuration missing. Check your Supabase keys.");
        setStatus("error");
        return;
      }

      const roomChannel = supabase.channel(`room:${matchedRoomId}`, {
        config: {
          broadcast: { self: false },
        },
      });
      activeChannelRef.current = roomChannel;

      const confirmHandshake = (confirmedGender?: Gender) => {
        if (attemptId !== attemptIdRef.current || handshakeConfirmedRef.current) {
          return;
        }
        handshakeConfirmedRef.current = true;
        silentRetryCountRef.current = 0;

        if (readyRetryTimerRef.current) {
          clearTimeout(readyRetryTimerRef.current);
          readyRetryTimerRef.current = null;
        }
        if (handshakeTimeoutRef.current) {
          clearTimeout(handshakeTimeoutRef.current);
          handshakeTimeoutRef.current = null;
        }
        if (confirmedGender) {
          setPartnerGender(confirmedGender);
        }
        setStatus("chatting");
      };

      roomChannel
        .on("broadcast", { event: "ready" }, ({ payload }) => {
          if (attemptId !== attemptIdRef.current) return;
          const parsed = roomHandshakePayloadSchema.safeParse(payload);
          if (!parsed.success || parsed.data.senderId === selfClientId) {
            return;
          }

          confirmHandshake(parsed.data.gender);

          if (activeChannelRef.current === roomChannel) {
            void roomChannel
              .send({
                type: "broadcast",
                event: "ready_ack",
                payload: {
                  senderId: selfClientId,
                  gender: selfGender,
                },
              })
              .catch(() => undefined);
          }
        })
        .on("broadcast", { event: "ready_ack" }, ({ payload }) => {
          if (attemptId !== attemptIdRef.current) return;
          const parsed = roomHandshakePayloadSchema.safeParse(payload);
          if (!parsed.success || parsed.data.senderId === selfClientId) {
            return;
          }
          confirmHandshake(parsed.data.gender);
        })
        .on("broadcast", { event: "message" }, ({ payload }) => {
          if (attemptId !== attemptIdRef.current) return;
          const parsed = roomMessagePayloadSchema.safeParse(payload);
          if (!parsed.success || parsed.data.senderId === selfClientId) {
            return;
          }

          if (!handshakeConfirmedRef.current) {
            confirmHandshake();
          }

          // Clear partner typing indicator immediately when a message arrives
          if (partnerTypingTimerRef.current) {
            clearTimeout(partnerTypingTimerRef.current);
            partnerTypingTimerRef.current = null;
          }
          setIsPartnerTyping(false);

          const cleanText = parsed.data.text.trim();
          if (!cleanText) return;

          setMessages((prev) => {
            if (prev.some((m) => m.id === parsed.data.id)) {
              return prev;
            }
            const next = [
              ...prev,
              {
                id: parsed.data.id,
                sender: "stranger" as const,
                text: cleanText.slice(0, CHAT_LIMITS.maxMessageLength),
                timestamp: parsed.data.timestamp,
              },
            ];
            return next.length > CHAT_LIMITS.maxTranscriptBuffer
              ? next.slice(-CHAT_LIMITS.maxTranscriptBuffer)
              : next;
          });
        })
        .on("broadcast", { event: "typing" }, ({ payload }) => {
          if (
            attemptId !== attemptIdRef.current ||
            statusRef.current !== "chatting"
          ) {
            return;
          }
          const parsed = roomPeerEventPayloadSchema.safeParse(payload);
          if (!parsed.success || parsed.data.senderId === selfClientId) {
            return;
          }

          setIsPartnerTyping(true);
          if (partnerTypingTimerRef.current) {
            clearTimeout(partnerTypingTimerRef.current);
          }
          partnerTypingTimerRef.current = setTimeout(() => {
            partnerTypingTimerRef.current = null;
            if (attemptId === attemptIdRef.current) {
              setIsPartnerTyping(false);
            }
          }, CHAT_LIMITS.partnerTypingTimeoutMs);
        })
        .on("broadcast", { event: "leave" }, ({ payload }) => {
          if (attemptId !== attemptIdRef.current) return;
          const parsed = roomPeerEventPayloadSchema.safeParse(payload);
          if (!parsed.success || parsed.data.senderId === selfClientId) {
            return;
          }

          if (!handshakeConfirmedRef.current) {
            void handleGhostMatchOrRoomFailure(attemptId);
            return;
          }

          clearProtocolTimersAndAbort();
          setIsPartnerTyping(false);
          setIsConfirmingNext(false);
          setStatus("partner_left");
          void releaseActiveChannel();
        });

      try {
        await subscribeChannelWithTimeout(roomChannel, attemptId);
      } catch {
        if (attemptId === attemptIdRef.current) {
          await handleGhostMatchOrRoomFailure(attemptId);
        }
        return;
      }

      if (
        attemptId !== attemptIdRef.current ||
        activeChannelRef.current !== roomChannel
      ) {
        return;
      }

      // Broadcast initial `ready`
      void roomChannel
        .send({
          type: "broadcast",
          event: "ready",
          payload: {
            senderId: selfClientId,
            gender: selfGender,
          },
        })
        .catch(() => undefined);

      // Re-send `ready` once at 1.5s if not yet confirmed
      readyRetryTimerRef.current = setTimeout(() => {
        readyRetryTimerRef.current = null;
        if (
          attemptId === attemptIdRef.current &&
          !handshakeConfirmedRef.current &&
          activeChannelRef.current === roomChannel
        ) {
          void roomChannel
            .send({
              type: "broadcast",
              event: "ready",
              payload: {
                senderId: selfClientId,
                gender: selfGender,
              },
            })
            .catch(() => undefined);
        }
      }, CHAT_LIMITS.readyRetryMs);

      // 5s ghost-match timeout -> leave room cleanly & auto-retry up to 3 times silently
      handshakeTimeoutRef.current = setTimeout(() => {
        handshakeTimeoutRef.current = null;
        if (
          attemptId === attemptIdRef.current &&
          !handshakeConfirmedRef.current
        ) {
          void handleGhostMatchOrRoomFailure(attemptId);
        }
      }, CHAT_LIMITS.handshakeTimeoutMs);
    },
    [
      clearProtocolTimersAndAbort,
      handleGhostMatchOrRoomFailure,
      releaseActiveChannel,
      setStatus,
      subscribeChannelWithTimeout,
    ]
  );

  const beginMatchmaking = useCallback(
    async (options?: {
      resetSilentRetries?: boolean;
      overridePreference?: Preference;
      delayMs?: number;
      sendRoomLeave?: boolean;
    }) => {
      const currentSession = readOrInitSessionFromStorage();
      if (!currentSession.campusVerified) {
        return;
      }
      const selfGender: Gender = currentSession.gender || "unspecified";
      const selfClientId = currentSession.clientId;
      const effectivePreference =
        options?.overridePreference ?? currentSession.preference;

      const attemptId = ++attemptIdRef.current;
      hasEnteredRoomRef.current = false;
      handshakeConfirmedRef.current = false;
      serverRetryCountRef.current = 0;

      if (options?.resetSilentRetries !== false) {
        silentRetryCountRef.current = 0;
      }

      clearProtocolTimersAndAbort();

      // Wipe previous chat transcript immediately upon leaving or starting a new search
      setMessages([]);
      setRoomId(null);
      setPartnerId(null);
      setPartnerGender(null);
      setIsPartnerTyping(false);
      setIsConfirmingNext(false);
      setShowSlowPreferencePrompt(false);
      setErrorMessage(null);

      if (!isBrowserEnvConfigured()) {
        setErrorMessage(
          "Supabase environment keys are not configured yet. Add your 3 keys to .env and restart."
        );
        setStatus("error");
        return;
      }

      setStatus("subscribing");

      // Release any prior channel (flushing `leave` if transitioning from an active room)
      await releaseActiveChannel(
        options?.sendRoomLeave ? { sendLeaveFrom: selfClientId } : undefined
      );

      if (attemptId !== attemptIdRef.current) {
        return;
      }

      if (options?.delayMs && options.delayMs > 0) {
        await new Promise<void>((resolve) => {
          transitionDelayTimerRef.current = setTimeout(() => {
            transitionDelayTimerRef.current = null;
            resolve();
          }, options.delayMs);
        });
      }

      if (attemptId !== attemptIdRef.current) {
        return;
      }

      // Start 12s slow-preference helper timer when filtering by specific gender
      if (effectivePreference !== "any") {
        slowPreferenceTimerRef.current = setTimeout(() => {
          slowPreferenceTimerRef.current = null;
          if (
            attemptId === attemptIdRef.current &&
            (statusRef.current === "subscribing" ||
              statusRef.current === "searching")
          ) {
            setShowSlowPreferencePrompt(true);
          }
        }, CHAT_LIMITS.slowPreferenceThresholdMs);
      }

      let supabase;
      try {
        supabase = getSupabaseBrowser();
      } catch (err) {
        setErrorMessage(
          err instanceof EnvConfigurationError
            ? "Supabase environment variables are missing or invalid."
            : "Unable to initialize realtime client."
        );
        setStatus("error");
        return;
      }

      // Subscribe-before-match: ALWAYS subscribe to `signal:<clientId>` BEFORE calling POST /api/match
      const signalChannel = supabase.channel(`signal:${selfClientId}`, {
        config: {
          broadcast: { self: false },
        },
      });
      activeChannelRef.current = signalChannel;

      signalChannel.on("broadcast", { event: "matched" }, ({ payload }) => {
        if (attemptId !== attemptIdRef.current || hasEnteredRoomRef.current) {
          return;
        }
        const parsed = signalMatchedPayloadSchema.safeParse(payload);
        if (!parsed.success) {
          return;
        }
        void enterMatchedRoom(
          attemptId,
          parsed.data.roomId,
          parsed.data.partnerId,
          parsed.data.partnerGender,
          selfClientId,
          selfGender
        );
      });

      try {
        await subscribeChannelWithTimeout(signalChannel, attemptId);
      } catch {
        if (attemptId !== attemptIdRef.current) return;
        clearProtocolTimersAndAbort();
        await releaseActiveChannel();
        if (attemptId !== attemptIdRef.current) return;
        setErrorMessage(
          "Could not subscribe to realtime matchmaking. Check your connection and tap Retry."
        );
        setStatus("error");
        return;
      }

      if (attemptId !== attemptIdRef.current || hasEnteredRoomRef.current) {
        return;
      }

      // Ensure any prior /api/leave call finishes before inserting into waiting_queue
      await leavePromiseRef.current;

      if (attemptId !== attemptIdRef.current || hasEnteredRoomRef.current) {
        return;
      }

      setStatus("searching");

      const callMatchEndpoint = async (isHeartbeat: boolean): Promise<void> => {
        if (attemptId !== attemptIdRef.current || hasEnteredRoomRef.current) {
          return;
        }

        if (isHeartbeat) {
          if (
            heartbeatInFlightRef.current ||
            alreadyMatchedGraceTimerRef.current !== null
          ) {
            return;
          }
          heartbeatInFlightRef.current = true;
        }

        const controller = new AbortController();
        abortControllerRef.current = controller;

        try {
          const response = await fetch("/api/match", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              clientId: selfClientId,
              gender: selfGender,
              preference: effectivePreference,
              lastPartnerId: lastPartnerIdRef.current,
              isHeartbeat,
            }),
            signal: controller.signal,
          });

          if (attemptId !== attemptIdRef.current || hasEnteredRoomRef.current) {
            return;
          }

          if (!response.ok) {
            let serverError = "Matchmaking request failed. Tap Retry.";
            try {
              const errJson = (await response.json()) as { error?: string };
              if (errJson.error) {
                serverError = errJson.error;
              }
            } catch {
              // Keep fallback message
            }
            clearProtocolTimersAndAbort();
            await releaseActiveChannel();
            if (attemptId !== attemptIdRef.current) return;
            setErrorMessage(serverError);
            setStatus("error");
            return;
          }

          const result = (await response.json()) as MatchApiResponse;
          if (attemptId !== attemptIdRef.current || hasEnteredRoomRef.current) {
            return;
          }

          if (result.matched && result.status === "matched") {
            await enterMatchedRoom(
              attemptId,
              result.roomId,
              result.partnerId,
              result.partnerGender,
              selfClientId,
              selfGender
            );
            return;
          }

          if (!result.matched && result.status === "retry") {
            if (serverRetryCountRef.current < 3) {
              serverRetryCountRef.current += 1;
              transitionDelayTimerRef.current = setTimeout(() => {
                transitionDelayTimerRef.current = null;
                if (
                  attemptId === attemptIdRef.current &&
                  !hasEnteredRoomRef.current
                ) {
                  void callMatchEndpoint(false);
                }
              }, 250);
            } else {
              clearProtocolTimersAndAbort();
              await releaseActiveChannel();
              if (attemptId !== attemptIdRef.current) return;
              setErrorMessage("Couldn't connect — tap to retry");
              setStatus("error");
            }
            return;
          }

          if (!result.matched && result.status === "already_matched") {
            // Stop heartbeating during the 4s grace window while awaiting in-flight signal broadcast
            if (heartbeatIntervalRef.current) {
              clearInterval(heartbeatIntervalRef.current);
              heartbeatIntervalRef.current = null;
            }
            if (!alreadyMatchedGraceTimerRef.current) {
              alreadyMatchedGraceTimerRef.current = setTimeout(() => {
                alreadyMatchedGraceTimerRef.current = null;
                if (
                  attemptId === attemptIdRef.current &&
                  !hasEnteredRoomRef.current &&
                  statusRef.current === "searching"
                ) {
                  // Self-heal: tab likely missed signal or timed out >35s while backgrounded
                  void callMatchEndpoint(false);
                }
              }, CHAT_LIMITS.alreadyMatchedGraceMs);
            }
            return;
          }

          // status === "waiting": ensure 15s heartbeat interval is running
          serverRetryCountRef.current = 0;
          if (!heartbeatIntervalRef.current) {
            heartbeatIntervalRef.current = setInterval(() => {
              if (
                attemptId === attemptIdRef.current &&
                statusRef.current === "searching" &&
                !hasEnteredRoomRef.current
              ) {
                void callMatchEndpoint(true);
              }
            }, CHAT_LIMITS.heartbeatIntervalMs);
          }
        } catch (err) {
          if (
            (err instanceof DOMException && err.name === "AbortError") ||
            attemptId !== attemptIdRef.current ||
            hasEnteredRoomRef.current
          ) {
            return;
          }

          // On transient network drop during heartbeat, keep waiting for next heartbeat tick
          if (isHeartbeat) {
            return;
          }

          clearProtocolTimersAndAbort();
          await releaseActiveChannel();
          if (attemptId !== attemptIdRef.current) return;
          setErrorMessage(
            "Network error while searching. Check your connection and tap Retry."
          );
          setStatus("error");
        } finally {
          if (isHeartbeat) {
            heartbeatInFlightRef.current = false;
          }
          if (abortControllerRef.current === controller) {
            abortControllerRef.current = null;
          }
        }
      };

      await callMatchEndpoint(false);
    },
    [
      clearProtocolTimersAndAbort,
      enterMatchedRoom,
      releaseActiveChannel,
      setStatus,
      subscribeChannelWithTimeout,
    ]
  );

  useEffect(() => {
    beginMatchmakingRef.current = beginMatchmaking;
  }, [beginMatchmaking]);

  const setGender = useCallback((gender: Gender) => {
    updateSessionStore({ gender });
  }, []);

  const setPreference = useCallback((preference: Preference) => {
    updateSessionStore({ preference });
  }, []);

  const markCampusVerified = useCallback(() => {
    updateSessionStore({ campusVerified: true });
  }, []);

  const startChat = useCallback(() => {
    void beginMatchmaking({ resetSilentRetries: true });
  }, [beginMatchmaking]);

  const stopChat = useCallback(() => {
    const prevStatus = statusRef.current;
    const currentClientId = sessionRef.current.clientId;
    if (partnerIdRef.current) {
      lastPartnerIdRef.current = partnerIdRef.current;
    }

    attemptIdRef.current += 1;
    hasEnteredRoomRef.current = false;
    handshakeConfirmedRef.current = false;
    silentRetryCountRef.current = 0;

    clearProtocolTimersAndAbort();

    if (prevStatus === "searching" || prevStatus === "subscribing") {
      sendLeaveQueueRequest(currentClientId);
    }

    const shouldSendRoomLeave =
      prevStatus === "chatting" || prevStatus === "connecting_room";

    setMessages([]);
    setRoomId(null);
    setPartnerId(null);
    setPartnerGender(null);
    setIsPartnerTyping(false);
    setIsConfirmingNext(false);
    setShowSlowPreferencePrompt(false);
    setErrorMessage(null);
    setStatus("idle");

    void releaseActiveChannel(
      shouldSendRoomLeave && currentClientId
        ? { sendLeaveFrom: currentClientId }
        : undefined
    );
  }, [clearProtocolTimersAndAbort, releaseActiveChannel, sendLeaveQueueRequest, setStatus]);

  const forceNextChat = useCallback(() => {
    const currentStatus = statusRef.current;
    if (partnerIdRef.current) {
      lastPartnerIdRef.current = partnerIdRef.current;
    }
    const shouldSendLeave =
      currentStatus === "chatting" || currentStatus === "connecting_room";

    void beginMatchmaking({
      resetSilentRetries: true,
      delayMs: CHAT_LIMITS.nextCooldownMs,
      sendRoomLeave: shouldSendLeave,
    });
  }, [beginMatchmaking]);

  const requestNext = useCallback(() => {
    const currentStatus = statusRef.current;

    if (currentStatus === "chatting") {
      if (!isConfirmingNext) {
        setIsConfirmingNext(true);
        if (nextConfirmTimerRef.current) {
          clearTimeout(nextConfirmTimerRef.current);
        }
        nextConfirmTimerRef.current = setTimeout(() => {
          nextConfirmTimerRef.current = null;
          setIsConfirmingNext(false);
        }, CHAT_LIMITS.nextConfirmWindowMs);
        return;
      }

      // Second tap within 3 seconds -> confirmed Next!
      if (nextConfirmTimerRef.current) {
        clearTimeout(nextConfirmTimerRef.current);
        nextConfirmTimerRef.current = null;
      }
      setIsConfirmingNext(false);
      if (partnerIdRef.current) {
        lastPartnerIdRef.current = partnerIdRef.current;
      }

      void beginMatchmaking({
        resetSilentRetries: true,
        delayMs: CHAT_LIMITS.nextCooldownMs,
        sendRoomLeave: true,
      });
      return;
    }

    if (currentStatus === "partner_left" || currentStatus === "error") {
      if (partnerIdRef.current) {
        lastPartnerIdRef.current = partnerIdRef.current;
      }
      void beginMatchmaking({
        resetSilentRetries: true,
        delayMs:
          currentStatus === "partner_left" ? CHAT_LIMITS.nextCooldownMs : 0,
      });
      return;
    }

    if (
      currentStatus === "searching" ||
      currentStatus === "subscribing" ||
      currentStatus === "connecting_room"
    ) {
      stopChat();
    }
  }, [beginMatchmaking, isConfirmingNext, stopChat]);

  const sendMessage = useCallback((rawText: string): boolean => {
    if (statusRef.current !== "chatting" || !activeChannelRef.current) {
      return false;
    }

    const trimmed = rawText.trim();
    if (!trimmed || trimmed.length > CHAT_LIMITS.maxMessageLength) {
      return false;
    }

    const now = Date.now();
    if (now - lastSentAtRef.current < CHAT_LIMITS.sendCooldownMs) {
      return false;
    }

    const selfClientId = sessionRef.current.clientId;
    if (!selfClientId) {
      return false;
    }

    lastSentAtRef.current = now;
    lastTypingSentAtRef.current = 0;

    const messageId = generateUuidV4();

    setMessages((prev) => {
      const next = [
        ...prev,
        {
          id: messageId,
          sender: "me" as const,
          text: trimmed,
          timestamp: now,
        },
      ];
      return next.length > CHAT_LIMITS.maxTranscriptBuffer
        ? next.slice(-CHAT_LIMITS.maxTranscriptBuffer)
        : next;
    });

    void activeChannelRef.current
      .send({
        type: "broadcast",
        event: "message",
        payload: {
          id: messageId,
          senderId: selfClientId,
          text: trimmed,
          timestamp: now,
        },
      })
      .catch(() => undefined);

    return true;
  }, []);

  const notifyTyping = useCallback(() => {
    if (statusRef.current !== "chatting" || !activeChannelRef.current) {
      return;
    }

    const now = Date.now();
    if (now - lastTypingSentAtRef.current < CHAT_LIMITS.typingThrottleMs) {
      return;
    }

    const selfClientId = sessionRef.current.clientId;
    if (!selfClientId) {
      return;
    }

    lastTypingSentAtRef.current = now;

    void activeChannelRef.current
      .send({
        type: "broadcast",
        event: "typing",
        payload: { senderId: selfClientId },
      })
      .catch(() => undefined);
  }, []);

  const switchToAnyone = useCallback(() => {
    const prevStatus = statusRef.current;
    updateSessionStore({ preference: "any" });
    setShowSlowPreferencePrompt(false);

    if (prevStatus === "searching" || prevStatus === "subscribing") {
      void beginMatchmaking({
        resetSilentRetries: true,
        overridePreference: "any",
      });
    }
  }, [beginMatchmaking]);

  const dismissSlowPreferencePrompt = useCallback(() => {
    setShowSlowPreferencePrompt(false);
  }, []);

  // Reliable cleanup on tab close / mobile navigation (`pagehide`) and unmount
  useEffect(() => {
    const handlePageHide = () => {
      const currentStatus = statusRef.current;
      const currentClientId = sessionRef.current.clientId;
      if (!currentClientId) return;

      if (currentStatus === "searching" || currentStatus === "subscribing") {
        try {
          if (typeof navigator.sendBeacon === "function") {
            navigator.sendBeacon(
              "/api/leave",
              new Blob([JSON.stringify({ clientId: currentClientId })], {
                type: "application/json",
              })
            );
          } else {
            sendLeaveQueueRequest(currentClientId);
          }
        } catch {
          // Ignore pagehide beacon errors
        }
      } else if (
        (currentStatus === "chatting" || currentStatus === "connecting_room") &&
        activeChannelRef.current
      ) {
        void activeChannelRef.current
          .send({
            type: "broadcast",
            event: "leave",
            payload: { senderId: currentClientId },
          })
          .catch(() => undefined);
      }
    };

    window.addEventListener("pagehide", handlePageHide);

    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      const currentStatus = statusRef.current;
      const currentClientId = sessionRef.current.clientId;

      attemptIdRef.current += 1;
      clearProtocolTimersAndAbort();

      if (
        currentClientId &&
        (currentStatus === "searching" || currentStatus === "subscribing")
      ) {
        sendLeaveQueueRequest(currentClientId);
      }

      const shouldSendLeave =
        Boolean(currentClientId) &&
        (currentStatus === "chatting" || currentStatus === "connecting_room");

      void releaseActiveChannel(
        shouldSendLeave ? { sendLeaveFrom: currentClientId } : undefined
      );
    };
  }, [clearProtocolTimersAndAbort, releaseActiveChannel, sendLeaveQueueRequest]);

  // Strictly cap reportable transcript to the last 25 messages
  const reportableMessages = useMemo<ReportTranscriptEntry[]>(() => {
    return messages.slice(-CHAT_LIMITS.maxReportMessages).map((msg) => ({
      sender: msg.sender,
      text: msg.text,
      timestamp: msg.timestamp,
    }));
  }, [messages]);

  return {
    status,
    clientId: session.clientId,
    gender: session.gender,
    preference: session.preference,
    campusVerified: session.campusVerified,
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
    setGender,
    setPreference,
    markCampusVerified,
    startChat,
    requestNext,
    forceNextChat,
    stopChat,
    sendMessage,
    notifyTyping,
    switchToAnyone,
    dismissSlowPreferencePrompt,
  };
}
