import { z } from 'zod';
import { requireStudent } from '@/server/authz';
import { ApiError, json, route } from '@/server/http';
import { submitAttempt } from '@/server/services/applications';

type P = { params: Promise<{ attemptId: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 32 (idempotent)
export const POST = route<P>(async (_req, { params }) => {
  const s = await requireStudent();
  return json(await submitAttempt(s, uuid((await params).attemptId)));
});
