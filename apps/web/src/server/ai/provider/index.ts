import 'server-only';
import { env } from '@/server/env';
import { createAiandProvider } from './aiand';
import { createMockProvider } from './mock';
import type { AiProvider } from './types';

let cached: AiProvider | undefined;
export function getProvider(): AiProvider {
  if (cached) return cached;
  const e = env();
  cached = e.AI_PROVIDER === 'aiand' ? createAiandProvider(e.AIAND_API_KEY!, e.AIAND_BASE_URL) : createMockProvider();
  return cached;
}
