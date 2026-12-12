import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { createServiceClient } from './service-client';
import { sweepStaleOperations } from './ai-operations';
import { expireAttempts, staleQueuedEvaluations } from './store';

export function cronAuthorized(header: string | null, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`);
  const got = Buffer.from(header ?? '');
  return got.length === expected.length && timingSafeEqual(got, expected);
}

/** API 52 work: time out AI ops, expire attempts, prune rate-limit buckets, and return queued evaluations whose
 * after() work never started (the route runs them). */
export async function runSweep() {
  const timedOut = await sweepStaleOperations();
  const expired = await expireAttempts();
  const { data: pruned } = await createServiceClient().rpc('rate_limit_cleanup');
  const pendingEvaluations = await staleQueuedEvaluations();
  return { timedOut, expired, pruned: (pruned as number) ?? 0, pendingEvaluations };
}
