import { z } from 'zod';
import { requireOrgMember } from '@/server/authz';
import { ApiError, json, route } from '@/server/http';
import { getOpportunity } from '@/server/services/opportunities';
import { listApplicants } from '@/server/services/review';

type P = { params: Promise<{ id: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 38 — no overall score, no ranking (§3.2).
export const GET = route<P>(async (_req, { params }) => {
  const s = await requireOrgMember();
  const opp = await getOpportunity(s, uuid((await params).id));
  return json({ items: await listApplicants(s, opp.id), nextCursor: null });
});
