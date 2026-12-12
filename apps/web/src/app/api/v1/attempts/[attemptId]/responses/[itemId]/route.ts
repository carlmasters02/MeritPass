import { z } from 'zod';
import { ResponseInput } from '@meritpass/contracts';
import { requireStudent } from '@/server/authz';
import { ApiError, json, parseJson, route } from '@/server/http';
import { enforceRateLimit } from '@/server/rate-limit';
import { saveResponse } from '@/server/services/applications';

type P = { params: Promise<{ attemptId: string; itemId: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 31 — autosave with revision check (409 CONFLICT / DEADLINE_PASSED).
export const PUT = route<P>(async (req, { params }) => {
  const s = await requireStudent();
  const p = await params;
  await enforceRateLimit('autosave', s.userId);
  const input = await parseJson(req, ResponseInput);
  return json(await saveResponse(s, uuid(p.attemptId), uuid(p.itemId), input));
});
