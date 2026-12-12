import { z } from 'zod';
import { requireOrgMember } from '@/server/authz';
import { ApiError, json, route } from '@/server/http';
import { validateVersion } from '@/server/services/assessments';

type P = { params: Promise<{ vId: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 22
export const POST = route<P>(async (_req, { params }) => {
  const s = await requireOrgMember();
  return json(await validateVersion(s, uuid((await params).vId)));
});
