import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { env } from '@/server/env';
import type { Database } from '@/server/db/database.types';

/**
 * Service-role client: BYPASSES RLS. Importable only from src/server/privileged/** (ESLint no-restricted-imports).
 * Every exported privileged function must assert the caller's rights before using it (§14.4, SEC-12).
 */
export function createServiceClient() {
  const e = env();
  return createClient<Database>(e.NEXT_PUBLIC_SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
