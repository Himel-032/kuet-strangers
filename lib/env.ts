export interface BrowserEnv {
  supabaseUrl: string;
  supabasePublishableKey: string;
}

export interface ServerEnv extends BrowserEnv {
  supabaseSecretKey: string;
}

export class EnvConfigurationError extends Error {
  public readonly missingOrInvalidKeys: string[];

  constructor(missingOrInvalidKeys: string[], detail: string) {
    super(detail);
    this.name = "EnvConfigurationError";
    this.missingOrInvalidKeys = missingOrInvalidKeys;
  }
}

const PLACEHOLDER_PATTERNS = [
  "your-project-ref.supabase.co",
  "replace_with_your",
  "<your-",
  "example.supabase.co",
];

function isPlaceholder(value: string): boolean {
  const lower = value.toLowerCase();
  return PLACEHOLDER_PATTERNS.some((pattern) => lower.includes(pattern));
}

function validateSupabaseUrl(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed || isPlaceholder(trimmed)) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function validatePublishableKey(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed || isPlaceholder(trimmed)) {
    return null;
  }
  // Guard against accidentally pasting the secret key into a NEXT_PUBLIC_ variable.
  if (trimmed.startsWith("sb_secret_")) {
    return null;
  }
  if (trimmed.length < 16 || /\s/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

function validateSecretKey(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed || isPlaceholder(trimmed)) {
    return null;
  }
  // Guard against accidentally pasting the publishable key into SUPABASE_SECRET_KEY.
  if (trimmed.startsWith("sb_publishable_")) {
    return null;
  }
  if (trimmed.length < 16 || /\s/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

/**
 * Validates and returns browser-safe public environment variables.
 * Uses static `process.env.NEXT_PUBLIC_*` property accesses so Next.js can inline them.
 */
export function getBrowserEnv(): BrowserEnv {
  const supabaseUrl = validateSupabaseUrl(
    process.env.NEXT_PUBLIC_SUPABASE_URL
  );
  const supabasePublishableKey = validatePublishableKey(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );

  const invalid: string[] = [];
  if (!supabaseUrl) {
    invalid.push("NEXT_PUBLIC_SUPABASE_URL");
  }
  if (!supabasePublishableKey) {
    invalid.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  }

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new EnvConfigurationError(
      invalid,
      `Missing or invalid public Supabase environment variable(s): ${invalid.join(", ")}. Check your .env file.`
    );
  }

  return {
    supabaseUrl,
    supabasePublishableKey,
  };
}

/**
 * Non-throwing check for public Supabase configuration (safe in client and server components).
 */
export function isBrowserEnvConfigured(): boolean {
  const supabaseUrl = validateSupabaseUrl(
    process.env.NEXT_PUBLIC_SUPABASE_URL
  );
  const supabasePublishableKey = validatePublishableKey(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
  return Boolean(supabaseUrl && supabasePublishableKey);
}

/**
 * Validates and returns all 3 required environment variables on the server.
 * Never exposes actual secret values in thrown error messages.
 */
export function getServerEnv(): ServerEnv {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() must never be called in browser code.");
  }

  const supabaseUrl = validateSupabaseUrl(
    process.env.NEXT_PUBLIC_SUPABASE_URL
  );
  const supabasePublishableKey = validatePublishableKey(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
  const supabaseSecretKey = validateSecretKey(process.env.SUPABASE_SECRET_KEY);

  const invalid: string[] = [];
  if (!supabaseUrl) {
    invalid.push("NEXT_PUBLIC_SUPABASE_URL");
  }
  if (!supabasePublishableKey) {
    invalid.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  }
  if (!supabaseSecretKey) {
    invalid.push("SUPABASE_SECRET_KEY");
  }

  if (!supabaseUrl || !supabasePublishableKey || !supabaseSecretKey) {
    throw new EnvConfigurationError(
      invalid,
      `Missing or invalid server Supabase environment variable(s): ${invalid.join(", ")}. Check your .env or Vercel Environment Variables.`
    );
  }

  return {
    supabaseUrl,
    supabasePublishableKey,
    supabaseSecretKey,
  };
}

/**
 * Non-throwing server check returning which required env variable names are missing/invalid
 * without ever exposing any values.
 */
export function getServerConfigStatus(): {
  configured: boolean;
  missingKeys: string[];
} {
  if (typeof window !== "undefined") {
    return {
      configured: isBrowserEnvConfigured(),
      missingKeys: [],
    };
  }

  const missingKeys: string[] = [];
  if (!validateSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL)) {
    missingKeys.push("NEXT_PUBLIC_SUPABASE_URL");
  }
  if (
    !validatePublishableKey(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
  ) {
    missingKeys.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  }
  if (!validateSecretKey(process.env.SUPABASE_SECRET_KEY)) {
    missingKeys.push("SUPABASE_SECRET_KEY");
  }

  return {
    configured: missingKeys.length === 0,
    missingKeys,
  };
}
