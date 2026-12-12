import type { z } from 'zod';
import type { AiOpKind } from '@meritpass/contracts';

export type AiOpKindT = z.infer<typeof AiOpKind>;

export interface StructuredRequest {
  operationKind: AiOpKindT;
  model: string;
  system: string;
  user: string;
  schemaName: string;
  jsonSchema: Record<string, unknown>;
  temperature: number;
  seed: number;
  maxOutputTokens: number;
  timeoutMs: number;
  /** Mock provider only: fixture selector (input hash). */
  fixtureKey?: string;
  signal?: AbortSignal;
}

export interface StructuredResult {
  rawText: string;
  usage: { inputTokens: number; outputTokens: number } | null;
  model: string;
  providerRequestId: string | null;
  providerCost: string | null;
  providerCostCurrency: string | null;
  latencyMs: number;
  finishReason: string | null;
}

export interface AiProvider {
  readonly name: 'aiand' | 'mock';
  completeStructured(req: StructuredRequest): Promise<StructuredResult>;
}

/** Normalized provider failure (§19.7). `retryable` drives run-operation retries. */
export type AiErrorKind =
  | 'TRANSIENT'        // 5xx, timeouts, connection
  | 'RATE_LIMITED'     // 429 time-based
  | 'CONCURRENCY'      // 429 concurrency buckets
  | 'BUDGET'           // 402 credits / caps
  | 'CONTEXT_LENGTH'   // 400 context_length_exceeded
  | 'CONFIG'           // 403/404 model problems
  | 'AUTH'             // 401
  | 'BAD_REQUEST';     // other 4xx

export class AiProviderError extends Error {
  constructor(
    public readonly kind: AiErrorKind,
    public readonly status: number | null,
    public readonly providerCode: string | null,
    public readonly retryAfterMs: number | null = null,
  ) {
    super(`${kind}${providerCode ? `:${providerCode}` : ''}`);
  }
  get retryable() {
    return this.kind === 'TRANSIENT' || this.kind === 'RATE_LIMITED' || this.kind === 'CONCURRENCY';
  }
}

export function classifyProviderError(status: number | null, code: string | null, policy: string | null, retryAfter: string | null): AiProviderError {
  const ra = retryAfter && /^\d+(\.\d+)?$/.test(retryAfter) ? Math.round(parseFloat(retryAfter) * 1000) : null;
  if (status === null) return new AiProviderError('TRANSIENT', null, code);
  if (status >= 500) return new AiProviderError('TRANSIENT', status, code);
  if (status === 429) {
    const conc = policy === 'concurrency' || policy === 'global_concurrency';
    return new AiProviderError(conc ? 'CONCURRENCY' : 'RATE_LIMITED', status, code, ra);
  }
  if (status === 402) return new AiProviderError('BUDGET', status, code);
  if (status === 401) return new AiProviderError('AUTH', status, code);
  if (status === 400 && code === 'context_length_exceeded') return new AiProviderError('CONTEXT_LENGTH', status, code);
  if (status === 403 || status === 404) return new AiProviderError('CONFIG', status, code);
  return new AiProviderError('BAD_REQUEST', status, code);
}
