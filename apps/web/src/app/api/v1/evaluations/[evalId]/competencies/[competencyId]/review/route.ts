import { z } from 'zod';
import { CompetencyReviewInput } from '@meritpass/contracts';
import { requireOrgMember } from '@/server/authz';
import { ApiError, parseJson, route } from '@/server/http';
import { assertEvaluationInOrg, reviewCompetency } from '@/server/services/review';

type P = { params: Promise<{ evalId: string; competencyId: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 56 — requires the evidence card to have been opened (409 EVIDENCE_NOT_VIEWED).
export const PUT = route<P>(async (req, { params }) => {
  const s = await requireOrgMember();
  const p = await params;
  const input = await parseJson(req, CompetencyReviewInput);
  await assertEvaluationInOrg(s, uuid(p.evalId));
  await reviewCompetency(s, p.evalId, uuid(p.competencyId), input.outcome, input.note);
  return new Response(null, { status: 204 });
});
