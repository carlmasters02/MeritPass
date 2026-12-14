import { z } from 'zod';
import { requireOrgMember } from '@/server/authz';
import { ApiError, json, route } from '@/server/http';
import { assertEvaluationInOrg } from '@/server/services/review';
import { draftInterviewGuide, getInterviewGuide } from '@/server/services/interview-guide';

type P = { params: Promise<{ evalId: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// D-20261214-2: interview follow-up questions (employer only; candidates can never read them).
export const GET = route<P>(async (_req, { params }) => {
  const evalId = uuid((await params).evalId);
  const s = await requireOrgMember();
  await assertEvaluationInOrg(s, evalId);
  return json({ guide: await getInterviewGuide(s, evalId) });
});

export const POST = route<P>(async (_req, { params }) => {
  const evalId = uuid((await params).evalId);
  const s = await requireOrgMember();
  await assertEvaluationInOrg(s, evalId);
  return json({ guide: await draftInterviewGuide(s, evalId) }, 201);
});
