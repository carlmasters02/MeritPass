import { z } from 'zod';
import { StatusChangeInput } from '@meritpass/contracts';
import { requireOrgMember } from '@/server/authz';
import { ApiError, json, parseJson, route } from '@/server/http';
import { getApplicantReview, setStatus } from '@/server/services/review';

type P = { params: Promise<{ id: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 40 — decisions require completed human review (FR-REV-08, enforced in set_application_status).
export const POST = route<P>(async (req, { params }) => {
  const s = await requireOrgMember();
  const id = uuid((await params).id);
  const input = await parseJson(req, StatusChangeInput);
  await setStatus(s, id, input.to, input.note);
  return json((await getApplicantReview(s, id)).application);
});
