import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/env";

let adminClient: SupabaseClient | null = null;
let cachedAdminKey: string | null = null;

/**
 * Lazily instantiates the server-only Supabase admin client using `SUPABASE_SECRET_KEY`.
 * Guarded by `server-only` so importing this module in client code fails the build immediately.
 */
export function getSupabaseAdmin(): SupabaseClient {
  const { supabaseUrl, supabaseSecretKey } = getServerEnv();
  const configKey = `${supabaseUrl}::${supabaseSecretKey}`;

  if (!adminClient || cachedAdminKey !== configKey) {
    adminClient = createClient(supabaseUrl, supabaseSecretKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    cachedAdminKey = configKey;
  }

  return adminClient;
}
