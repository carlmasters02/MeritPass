import { requireCron } from '@/server/authz';
import { route } from '@/server/http';
import { log } from '@/server/log';
import { runSweep } from '@/server/privileged/cron';

export const GET = route(async (req, { correlationId }) => {
  await requireCron(req);
  const r = await runSweep();
  log.info({ correlationId, ...r }, 'cron sweep');
  return new Response(null, { status: 204 });
});
