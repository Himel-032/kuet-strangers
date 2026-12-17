export const APP_CONFIG = {
  /** Change this single value to rebrand the entire app. */
  brandName: "KUET Strangers",
  brandShort: "KUET",
  subtitle: "Lighthearted, anonymous 1-on-1 campus chat.",
  privacyNote: "No accounts, no cookies — chats vanish the moment you leave.",
  communityNotice:
    "18+ campus community · Be decent to each other. Harassment or sharing personal info isn't welcome here.",
  waitingLines: [
    "Hanging out near the tea stall...",
    "Checking across the halls...",
    "Finding someone free between classes...",
  ],
} as const;

export const CHAT_LIMITS = {
  maxMessageLength: 1000,
  charCounterThreshold: 850,
  maxTranscriptBuffer: 200,
  maxReportMessages: 25,
  maxReportDetailsLength: 500,
  reportCooldownSeconds: 30,
  sendCooldownMs: 450,
  typingThrottleMs: 2000,
  partnerTypingTimeoutMs: 3500,
  subscribeTimeoutMs: 10000,
  heartbeatIntervalMs: 15000,
  alreadyMatchedGraceMs: 4000,
  readyRetryMs: 1500,
  handshakeTimeoutMs: 5000,
  maxSilentRetries: 3,
  nextConfirmWindowMs: 3000,
  nextCooldownMs: 1000,
  slowPreferenceThresholdMs: 12000,
} as const;

export const SESSION_STORAGE_KEY = "campus_strangers_ephemeral_v1";
