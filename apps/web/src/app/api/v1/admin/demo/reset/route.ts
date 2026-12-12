import { after } from 'next/server';
import { DemoResetInput } from '@meritpass/contracts';
import { requireAdmin, requireCron } from '@/server/authz';
import { env } from '@/server/env';
import { ApiError, json, parseJson, route } from '@/server/http';
import { log } from '@/server/log';
import { runDemoReset } from '@/server/privileged/demo';
import { runEvaluationSafe } from '@/server/services/evaluation/run';

export const maxDuration = 300;

// API 51 (FR-ADM-02). Admin session, or the server-to-server bearer secret for the first bootstrap (`pnpm demo:reset`).
// Only in demo mode. Seeded applications are evaluated after the response with the configured provider (labeled).
export const POST = route(async (req, { correlationId }) => {
  const bearer = req.headers.get('authorization');
  let actor: string;
  if (bearer) {
    await requireCron(req);
    actor = 'system';
  } else {
    actor = (await requireAdmin()).userId;
  }
  await parseJson(req, DemoResetInput);
  const e = env();
  if (!e.NEXT_PUBLIC_DEMO_MODE) throw new ApiError('FORBIDDEN');
  if (!e.DEMO_PASSWORD) throw new ApiError('INVALID_STATE', 'DEMO_PASSWORD is not configured.');
  const r = await runDemoReset(actor, e.DEMO_PASSWORD, e.APP_BASE_URL);
  after(async () => { for (const id of r.evaluationIds) await runEvaluationSafe(id); });
  log.info({ correlationId, seedVersion: r.seedVersion, durationMs: r.durationMs }, 'demo reset');
  return json(r);
});
