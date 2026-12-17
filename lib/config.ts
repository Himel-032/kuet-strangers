export const APP_CONFIG = {
  /** Change this single value to rebrand the entire app (e.g. "KUET Strangers"). */
  brandName: "CampusStrangers",
  subtitle: "Anonymous 1-on-1 campus text chat. Nothing saved.",
  privacyNote: "No login. Messages vanish when you leave.",
  communityNotice:
    "18+ university students only · Keep conversations respectful. Harassment, explicit content, or sharing personal details (doxxing) is strictly prohibited.",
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
