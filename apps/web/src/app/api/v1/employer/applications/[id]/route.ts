import { z } from 'zod';
import { requireOrgMember } from '@/server/authz';
import { ApiError, json, route } from '@/server/http';
import { getApplicantReview } from '@/server/services/review';

type P = { params: Promise<{ id: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 39
export const GET = route<P>(async (_req, { params }) => {
  const s = await requireOrgMember();
  return json(await getApplicantReview(s, uuid((await params).id)));
});
