import 'server-only';
import { createHash } from 'node:crypto';
import { env } from '@/server/env';
import { log } from '@/server/log';
import { insertOperation, spentTodayUsdMicros, updateOperation, type NewOperation } from '@/server/privileged/ai-operations';
import { estimateCostUsdMicros, providerCostToMicros } from './budget';
import { getProvider } from './provider';
import { AiProviderError, type AiProvider } from './provider/types';
import type { Exemplar, PromptModule, RuleViolation } from './prompts/types';
import { repairInstruction, validateOutput } from './validate';
import type { Json } from '@/server/db/database.types';

export type OpErrorCode = 'AI_OUTPUT_INVALID' | 'AI_UNAVAILABLE' | 'AI_BUDGET_EXCEEDED' | 'AI_AUTH' | 'TIMEOUT';

export function canonicalHash(value: unknown): string {
  const canon = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(canon)
    : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])]))
    : v;
  return createHash('sha256').update(JSON.stringify(canon(value))).digest('hex');
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const backoff = (attempt: number) => [1000, 3000][attempt] ?? 3000;

export interface RunDeps {
  provider?: AiProvider;
  /** For tests: skip DB persistence. */
  persist?: { update: typeof updateOperation; spentToday: typeof spentTodayUsdMicros };
}

export interface RunResult<O> { ok: true; output: O } 
export interface RunFailure { ok: false; errorCode: OpErrorCode; violations?: RuleViolation[] }

/**
 * Executes one AI call lifecycle for an existing operation row (§19.2, §19.7):
 * budget check → provider call (transient retry ×2) → validate → one repair call → accounting.
 * The caller maps a successful output to rows; nothing here writes domain data.
 */
export async function executeOperation<I, O>(
  opId: string,
  module: PromptModule<I, O>,
  input: I,
  exemplars: Exemplar[],
  deps: RunDeps = {},
): Promise<RunResult<O> | RunFailure> {
  const e = env();
  const provider = deps.provider ?? getProvider();
  const persist = deps.persist ?? { update: updateOperation, spentToday: spentTodayUsdMicros };
  const model = e[module.modelEnv];
  const { system, user } = module.build(input, exemplars);
  const started = new Date().toISOString();
  await persist.update(opId, { status: 'running', stage: 'validating', started_at: started, model });

  // Local daily budget (§19.9) — fail fast before calling the provider.
  const estimate = estimateCostUsdMicros(e.AI_PRICE_TABLE_JSON, model, Math.ceil((system.length + user.length) / 3), module.maxOutputTokens);
  if (provider.name === 'aiand' && (await persist.spentToday()) + estimate > e.AI_DAILY_BUDGET_USD * 1_000_000) {
    await persist.update(opId, { status: 'failed', error_code: 'AI_BUDGET_EXCEEDED', finished_at: new Date().toISOString() });
    return { ok: false, errorCode: 'AI_BUDGET_EXCEEDED' };
  }

  let attempts = 0, inTok = 0, outTok = 0, cost = 0, latency = 0;
  let userMsg = user;
  let lastViolations: RuleViolation[] = [];

  const rounds = 1 + (module.maxRepairs ?? 1);
  for (let validationRound = 0; validationRound < rounds; validationRound++) {
    let result;
    for (let transient = 0; ; transient++) {
      attempts++;
      try {
        result = await provider.completeStructured({
          operationKind: module.id, model, system, user: userMsg, schemaName: module.schemaName,
          jsonSchema: module.jsonSchema(), temperature: module.temperature, seed: module.seed,
          maxOutputTokens: module.maxOutputTokens, timeoutMs: module.timeoutMs, fixtureKey: canonicalHash(input),
        });
        break;
      } catch (err) {
        const pe = err instanceof AiProviderError ? err : null;
        log.warn({ opId, kind: pe?.kind ?? 'unknown', status: pe?.status, providerCode: pe?.providerCode }, 'ai provider error');
        if (pe?.retryable && transient < 2) {
          await sleep(pe.retryAfterMs ?? backoff(transient) + Math.floor(Math.random() * 250));
          continue;
        }
        const code: OpErrorCode =
          pe?.kind === 'BUDGET' ? 'AI_BUDGET_EXCEEDED' : pe?.kind === 'AUTH' ? 'AI_AUTH'
          : pe?.kind === 'CONTEXT_LENGTH' ? 'AI_OUTPUT_INVALID' : 'AI_UNAVAILABLE';
        await persist.update(opId, { status: 'failed', error_code: code, attempt_count: attempts, finished_at: new Date().toISOString() });
        return { ok: false, errorCode: code };
      }
    }
    inTok += result.usage?.inputTokens ?? 0;
    outTok += result.usage?.outputTokens ?? 0;
    latency += result.latencyMs;
    cost += providerCostToMicros(result.providerCost, result.providerCostCurrency)
      ?? estimateCostUsdMicros(e.AI_PRICE_TABLE_JSON, model, result.usage?.inputTokens ?? 0, result.usage?.outputTokens ?? 0);

    const v = validateOutput(result.rawText, result.finishReason, module.outputSchema, module.ruleChecks, input);
    const softOnly = !v.ok && v.value !== undefined && v.violations.every((x) => x.soft);
    if (v.ok || (softOnly && validationRound === rounds - 1)) {
      const value = v.ok ? v.value : v.value!;
      await persist.update(opId, {
        status: 'running', stage: 'saving', output: value as Json, // caller marks succeeded after storing rows
        validation_errors: v.ok ? null : (v.violations as unknown as Json), attempt_count: attempts, input_tokens: inTok,
        output_tokens: outTok, cost_usd_micros: cost, latency_ms: latency, model: result.model, finished_at: new Date().toISOString(),
      });
      return { ok: true, output: value };
    }
    lastViolations = v.violations;
    userMsg = `${user}\n\n${repairInstruction(v.violations)}`;
  }

  await persist.update(opId, {
    status: 'failed', error_code: 'AI_OUTPUT_INVALID', validation_errors: lastViolations as unknown as Json, attempt_count: attempts,
    input_tokens: inTok, output_tokens: outTok, cost_usd_micros: cost, latency_ms: latency, finished_at: new Date().toISOString(),
  });
  return { ok: false, errorCode: 'AI_OUTPUT_INVALID', violations: lastViolations };
}

/** Creates the queued operation row for a module (one active op per subject; null → 409 at the route). */
export async function enqueueOperation<I>(
  module: PromptModule<I, unknown>,
  input: I,
  meta: Omit<NewOperation, 'kind' | 'provider' | 'model' | 'promptId' | 'promptVersion' | 'inputHash'>,
) {
  const e = env();
  return insertOperation({
    ...meta,
    kind: module.id,
    provider: e.AI_PROVIDER,
    model: e[module.modelEnv],
    promptId: module.id,
    promptVersion: module.version,
    inputHash: canonicalHash(input),
  });
}
