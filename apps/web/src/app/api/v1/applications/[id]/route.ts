import { z } from 'zod';
import { UpdateApplicationInput } from '@meritpass/contracts';
import { requireStudent } from '@/server/authz';
import { ApiError, json, parseJson, route } from '@/server/http';
import { getApplication, updateApplication } from '@/server/services/applications';

type P = { params: Promise<{ id: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 28
export const GET = route<P>(async (_req, { params }) => {
  const s = await requireStudent();
  return json(await getApplication(s, uuid((await params).id)));
});

export const PATCH = route<P>(async (req, { params }) => {
  const s = await requireStudent();
  const input = await parseJson(req, UpdateApplicationInput);
  return json(await updateApplication(s, uuid((await params).id), input.motivation));
});
