import { z } from 'zod';
import { ReviewRequestInput } from '@meritpass/contracts';
import { requireStudent } from '@/server/authz';
import { ApiError, json, parseJson, route } from '@/server/http';
import { requestReview } from '@/server/services/applications';

type P = { params: Promise<{ id: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 37 (FR-RES-02)
export const POST = route<P>(async (req, { params }) => {
  const s = await requireStudent();
  const input = await parseJson(req, ReviewRequestInput);
  return json(await requestReview(s, uuid((await params).id), input.reason), 201);
});
