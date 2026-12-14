import 'server-only';
import { z } from 'zod';

// §14.6 — fail fast on missing/invalid server configuration.
const PriceTable = z.record(z.string(), z.object({ input: z.number().nonnegative(), output: z.number().nonnegative() }));

const EnvSchema = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: z.url(),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
    AI_PROVIDER: z.enum(['aiand', 'mock']).default('mock'),
    AIAND_API_KEY: z.string().optional(),
    AIAND_BASE_URL: z.url().default('https://api.aiand.com/v1'),
    AI_MODEL_ANALYSIS: z.string().min(1),
    AI_MODEL_GENERATION: z.string().min(1),
    AI_MODEL_EVALUATION: z.string().min(1),
    /** Second, independent rater for written answers (pass B). A different model family gives less correlated errors
     *  and a second hurdle for prompt injection. Empty = same model as pass A. */
    AI_MODEL_EVALUATION_SECOND: z.string().optional(),
    AI_MODEL_SUGGEST: z.string().min(1),
    AI_EXEMPLARS_ENABLED: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
    AI_DAILY_BUDGET_USD: z.coerce.number().positive().default(5),
    AI_PRICE_TABLE_JSON: z
      .string()
      .default('{}')
      .transform((s, ctx) => {
        try {
          return PriceTable.parse(JSON.parse(s));
        } catch {
          ctx.addIssue({ code: 'custom', message: 'AI_PRICE_TABLE_JSON must be a JSON price table' });
          return z.NEVER;
        }
      }),
    APP_BASE_URL: z.url(),
    NEXT_PUBLIC_DEMO_MODE: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
    CRON_SECRET: z.string().min(16),
    /** Demo accounts' shared password (FR-ADM-02); only in the gitignored .env / deployment secrets. */
    DEMO_PASSWORD: z.string().min(12).optional(),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  })
  .superRefine((env, ctx) => {
    if (env.AI_PROVIDER === 'aiand' && !env.AIAND_API_KEY) {
      ctx.addIssue({ code: 'custom', path: ['AIAND_API_KEY'], message: 'required when AI_PROVIDER=aiand' });
    }
  })
  .transform((e) => ({ ...e, AI_MODEL_EVALUATION_SECOND: e.AI_MODEL_EVALUATION_SECOND?.trim() || e.AI_MODEL_EVALUATION }));

export type ServerEnv = z.infer<typeof EnvSchema>;

let cached: ServerEnv | undefined;
export function env(): ServerEnv {
  if (cached) return cached;
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    // Never print values — only which variables are wrong.
    const names = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Invalid server environment: ${names}`);
  }
  cached = parsed.data;
  return cached;
}
