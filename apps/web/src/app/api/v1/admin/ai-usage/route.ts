import { z } from 'zod';
import { requireAdmin } from '@/server/authz';
import { json, parseQuery, route } from '@/server/http';
import { aiUsage } from '@/server/privileged/demo';

// API 47 (FR-ADM-01): usage aggregates by kind/provider/model; mock and recorded rows are flagged.
export const GET = route(async (req) => {
  const s = await requireAdmin();
  const q = parseQuery(req, z.object({ days: z.coerce.number().int().min(1).max(90).default(7) }).strict());
  return json(await aiUsage(s.userId, q.days));
});
