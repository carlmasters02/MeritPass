import { z } from 'zod';
import { PublishInput } from '@meritpass/contracts';
import { requireOrgMember } from '@/server/authz';
import { ApiError, json, parseJson, route } from '@/server/http';
import { publishVersion } from '@/server/services/assessments';

type P = { params: Promise<{ vId: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 23 (FR-ASM-06)
export const POST = route<P>(async (req, { params }) => {
  const s = await requireOrgMember();
  await parseJson(req, PublishInput);
  return json(await publishVersion(s, uuid((await params).vId)));
});
