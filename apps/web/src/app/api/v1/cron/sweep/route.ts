import { requireCron } from '@/server/authz';
import { route } from '@/server/http';
import { log } from '@/server/log';
import { runSweep } from '@/server/privileged/cron';
import { runEvaluationSafe } from '@/server/services/evaluation/run';

export const maxDuration = 300;

export const GET = route(async (req, { correlationId }) => {
  await requireCron(req);
  const r = await runSweep();
  for (const id of r.pendingEvaluations) await runEvaluationSafe(id);
  log.info({ correlationId, timedOut: r.timedOut, expired: r.expired, pruned: r.pruned, evaluations: r.pendingEvaluations.length }, 'cron sweep');
  return new Response(null, { status: 204 });
});
