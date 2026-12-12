import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { createServiceClient } from './service-client';
import { sweepStaleOperations } from './ai-operations';

export function cronAuthorized(header: string | null, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`);
  const got = Buffer.from(header ?? '');
  return got.length === expected.length && timingSafeEqual(got, expected);
}

/** API 52 work: time out AI ops, prune rate-limit buckets. (Attempt expiry is added with the attempt functions.) */
export async function runSweep() {
  const timedOut = await sweepStaleOperations();
  const { data: pruned } = await createServiceClient().rpc('rate_limit_cleanup');
  return { timedOut, pruned: (pruned as number) ?? 0 };
}
