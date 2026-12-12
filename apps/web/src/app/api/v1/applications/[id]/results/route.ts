import { z } from 'zod';
import { requireStudent } from '@/server/authz';
import { ApiError, json, route } from '@/server/http';
import { getResults } from '@/server/services/applications';

type P = { params: Promise<{ id: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 36 — 404 until the employer completes human review (FR-RES-01).
export const GET = route<P>(async (_req, { params }) => {
  const s = await requireStudent();
  return json(await getResults(s, uuid((await params).id)));
});
