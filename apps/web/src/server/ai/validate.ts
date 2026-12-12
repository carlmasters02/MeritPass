import type { z } from 'zod';
import type { RuleViolation } from './prompts/types';

export type ValidationOutcome<O> =
  | { ok: true; value: O }
  | { ok: false; violations: RuleViolation[]; value?: O };

/** AI output is untrusted: parse → Zod (strict) → deterministic rule checks. Nothing is written before this passes. */
export function validateOutput<I, O>(
  raw: string,
  finishReason: string | null,
  schema: z.ZodType<O>,
  rules: (input: I, output: O) => RuleViolation[],
  input: I,
): ValidationOutcome<O> {
  if (finishReason && finishReason !== 'stop') {
    return { ok: false, violations: [{ rule: 'TRUNCATED', message: `finish_reason=${finishReason}` }] };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, violations: [{ rule: 'JSON', message: 'output is not valid JSON' }] };
  }
  const res = schema.safeParse(parsed);
  if (!res.success) {
    return {
      ok: false,
      violations: res.error.issues.slice(0, 30).map((i) => ({ rule: 'SCHEMA', path: i.path.join('.'), message: i.message })),
    };
  }
  const violations = rules(input, res.data);
  return violations.length ? { ok: false, violations, value: res.data } : { ok: true, value: res.data };
}

export function repairInstruction(violations: RuleViolation[]): string {
  const list = violations.slice(0, 20).map((v) => `- [${v.rule}] ${v.path ? `${v.path}: ` : ''}${v.message}`).join('\n');
  return `Your previous output was rejected by validation. Fix every problem below and return the complete JSON again.\n${list}`;
}
