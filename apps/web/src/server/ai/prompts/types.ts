import type { z } from 'zod';
import type { AiOpKindT } from '../provider/types';

export interface RuleViolation { rule: string; path?: string; message: string }

export interface Exemplar { id: string; payload: unknown }

export interface PromptModule<I, O> {
  id: AiOpKindT;
  version: string;
  modelEnv: 'AI_MODEL_ANALYSIS' | 'AI_MODEL_GENERATION' | 'AI_MODEL_EVALUATION' | 'AI_MODEL_SUGGEST';
  temperature: number;
  seed: number;
  maxOutputTokens: number;
  timeoutMs: number;
  schemaName: string;
  inputSchema: z.ZodType<I>;
  outputSchema: z.ZodType<O>;
  /** JSON Schema sent to ai& (strict). Derived from outputSchema via z.toJSONSchema by default. */
  jsonSchema(): Record<string, unknown>;
  build(input: I, exemplars: Exemplar[]): { system: string; user: string };
  ruleChecks(input: I, output: O): RuleViolation[];
}
