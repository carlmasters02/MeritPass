import { z } from 'zod';
import { StartAttemptInput } from '@meritpass/contracts';
import { requireStudent } from '@/server/authz';
import { ApiError, json, parseJson, route } from '@/server/http';
import { startAttempt } from '@/server/services/applications';

type P = { params: Promise<{ id: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 29
export const POST = route<P>(async (req, { params }) => {
  await parseJson(req, StartAttemptInput); // { pledge: true }: the honesty pledge is required to start
  const s = await requireStudent();
  return json(await startAttempt(s, uuid((await params).id)), 201);
});
