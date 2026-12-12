import 'server-only';
import { createHash } from 'node:crypto';
import { ApiError } from '@/server/http';
import { rateLimitHit } from '@/server/privileged/rate-limit';

// SEC-09 policy table.
export const LIMITS = {
  auth: { windowSeconds: 15 * 60, max: 10 },
  aiOrg: { windowSeconds: 3600, max: 20 },
  aiStudentKatakana: { windowSeconds: 3600, max: 5 },
  autosave: { windowSeconds: 60, max: 120 },
  publicLinkView: { windowSeconds: 60, max: 60 },
  linkCreate: { windowSeconds: 86400, max: 20 },
} as const;
export type LimitName = keyof typeof LIMITS;

export function ipHash(req: Request): string {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
  // Salted so stored keys cannot be reversed to IPs by enumeration.
  return createHash('sha256').update(`${process.env.CRON_SECRET ?? ''}:${ip}`).digest('hex').slice(0, 32);
}

export async function enforceRateLimit(name: LimitName, subject: string) {
  const { windowSeconds, max } = LIMITS[name];
  const r = await rateLimitHit(`${name}:${subject}`, windowSeconds, max);
  if (!r.allowed) throw new ApiError('RATE_LIMITED', undefined, undefined, r.retryAfterSeconds);
}
