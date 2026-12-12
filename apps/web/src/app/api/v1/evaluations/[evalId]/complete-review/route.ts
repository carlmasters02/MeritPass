import { z } from 'zod';
import { CompleteReviewInput } from '@meritpass/contracts';
import { requireOrgMember } from '@/server/authz';
import { ApiError, parseJson, route } from '@/server/http';
import { assertEvaluationInOrg, completeReview } from '@/server/services/review';

type P = { params: Promise<{ evalId: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 54 — releases results to the student (FR-REV-08, FR-RES-01).
export const POST = route<P>(async (req, { params }) => {
  const s = await requireOrgMember();
  const evalId = uuid((await params).evalId);
  const input = await parseJson(req, CompleteReviewInput);
  await assertEvaluationInOrg(s, evalId);
  await completeReview(s, evalId, input.summary);
  return new Response(null, { status: 204 });
});
