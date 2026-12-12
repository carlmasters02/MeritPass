import { z } from 'zod';
import { ConsentsInput } from '@meritpass/contracts';
import { requireStudent } from '@/server/authz';
import { ApiError, parseJson, route } from '@/server/http';
import { recordConsents } from '@/server/services/applications';

type P = { params: Promise<{ id: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 33 (S-5)
export const POST = route<P>(async (req, { params }) => {
  const s = await requireStudent();
  const input = await parseJson(req, ConsentsInput);
  await recordConsents(s, uuid((await params).id), input.kinds, input.policyVersion);
  return new Response(null, { status: 204 });
});
