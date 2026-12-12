import { z } from 'zod';
import { ConfirmCriterionInput } from '@meritpass/contracts';
import { requireOrgMember } from '@/server/authz';
import { ApiError, parseJson, route } from '@/server/http';
import { assertEvaluationInOrg, confirmCriterion } from '@/server/services/review';

type P = { params: Promise<{ evalId: string; criterionScoreId: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 53 — confirms ONE flagged criterion; there is deliberately no bulk endpoint (FR-REV-10).
export const POST = route<P>(async (req, { params }) => {
  const s = await requireOrgMember();
  const p = await params;
  const input = await parseJson(req, ConfirmCriterionInput);
  await assertEvaluationInOrg(s, uuid(p.evalId));
  await confirmCriterion(s, p.evalId, uuid(p.criterionScoreId), input.reasonCode, input.note);
  return new Response(null, { status: 204 });
});
