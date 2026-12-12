import { z } from 'zod';
import { ResolveReviewRequestInput } from '@meritpass/contracts';
import { requireOrgMember } from '@/server/authz';
import { ApiError, parseJson, route } from '@/server/http';
import { resolveReviewRequest } from '@/server/services/review';

type P = { params: Promise<{ rid: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 42
export const POST = route<P>(async (req, { params }) => {
  const s = await requireOrgMember();
  const input = await parseJson(req, ResolveReviewRequestInput);
  await resolveReviewRequest(s, uuid((await params).rid), input.note);
  return new Response(null, { status: 204 });
});
