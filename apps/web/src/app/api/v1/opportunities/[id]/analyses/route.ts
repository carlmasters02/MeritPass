import { z } from 'zod';
import { requireOrgMember } from '@/server/authz';
import { ApiError, json, route } from '@/server/http';
import { enforceRateLimit } from '@/server/rate-limit';
import { startAnalysis } from '@/server/services/analysis';

export const maxDuration = 300;
type P = { params: Promise<{ id: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 11 (async, §14.5)
export const POST = route<P>(async (_req, { params, correlationId }) => {
  const s = await requireOrgMember();
  const id = uuid((await params).id);
  await enforceRateLimit('aiOrg', s.orgId);
  return json(await startAnalysis(s, id, correlationId), 202);
});
