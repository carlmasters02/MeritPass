import { z } from 'zod';
import { requireStudent } from '@/server/authz';
import { ApiError, json, route } from '@/server/http';
import { submitApplication } from '@/server/services/applications';

export const maxDuration = 300;
type P = { params: Promise<{ id: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 34 — submits and starts evaluation after the response (§14.5).
export const POST = route<P>(async (_req, { params }) => {
  const s = await requireStudent();
  return json(await submitApplication(s, uuid((await params).id)));
});
