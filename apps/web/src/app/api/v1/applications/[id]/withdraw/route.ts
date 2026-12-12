import { z } from 'zod';
import { WithdrawInput } from '@meritpass/contracts';
import { requireStudent } from '@/server/authz';
import { ApiError, json, parseJson, route } from '@/server/http';
import { withdrawApplication } from '@/server/services/applications';

type P = { params: Promise<{ id: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 35
export const POST = route<P>(async (req, { params }) => {
  const s = await requireStudent();
  const input = await parseJson(req, WithdrawInput);
  return json(await withdrawApplication(s, uuid((await params).id), input.note));
});
