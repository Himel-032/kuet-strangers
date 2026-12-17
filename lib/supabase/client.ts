import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getBrowserEnv } from "@/lib/env";

let browserClient: SupabaseClient | null = null;
let cachedConfigKey: string | null = null;

/**
 * Lazily instantiates the browser Supabase client for public Realtime Broadcast channels.
 * Explicitly disables auth session persistence so zero cookies or localStorage tokens are written.
 */
export function getSupabaseBrowser(): SupabaseClient {
  const { supabaseUrl, supabasePublishableKey } = getBrowserEnv();
  const configKey = `${supabaseUrl}::${supabasePublishableKey}`;

  if (!browserClient || cachedConfigKey !== configKey) {
    browserClient = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
    cachedConfigKey = configKey;
  }

  return browserClient;
}
