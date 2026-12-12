import 'server-only';
import { createServiceClient } from './service-client';

/** Privileged: the only caller is server/rate-limit.ts, which derives keys from the verified session or IP hash. */
export async function rateLimitHit(key: string, windowSeconds: number, max: number) {
  const db = createServiceClient();
  const { data, error } = await db.rpc('rate_limit_hit', { p_key: key, p_window_seconds: windowSeconds, p_max: max });
  if (error) throw new Error(`rate limit backend: ${error.code}`);
  const row = (Array.isArray(data) ? data[0] : data) as { allowed: boolean; retry_after_seconds: number };
  return { allowed: row.allowed, retryAfterSeconds: row.retry_after_seconds };
}
