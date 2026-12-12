import { z } from 'zod';
import { OverrideInput } from '@meritpass/contracts';
import { requireOrgMember } from '@/server/authz';
import { ApiError, parseJson, route } from '@/server/http';
import { assertEvaluationInOrg, overrideCriterion } from '@/server/services/review';

type P = { params: Promise<{ evalId: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 41 — new human_override row; original kept and superseded (§16.8).
export const POST = route<P>(async (req, { params }) => {
  const s = await requireOrgMember();
  const evalId = uuid((await params).evalId);
  const input = await parseJson(req, OverrideInput);
  await assertEvaluationInOrg(s, evalId);
  await overrideCriterion(s, evalId, input.criterionScoreId, input.score, input.reason);
  return new Response(null, { status: 204 });
});
