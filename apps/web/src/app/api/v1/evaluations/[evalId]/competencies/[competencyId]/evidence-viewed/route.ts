import { z } from 'zod';
import { requireOrgMember } from '@/server/authz';
import { ApiError, route } from '@/server/http';
import { assertEvaluationInOrg, evidenceViewed } from '@/server/services/review';

type P = { params: Promise<{ evalId: string; competencyId: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 55
export const POST = route<P>(async (_req, { params }) => {
  const s = await requireOrgMember();
  const p = await params;
  await assertEvaluationInOrg(s, uuid(p.evalId));
  await evidenceViewed(s, p.evalId, uuid(p.competencyId));
  return new Response(null, { status: 204 });
});
