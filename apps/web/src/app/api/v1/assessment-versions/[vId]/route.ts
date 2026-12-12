import { z } from 'zod';
import { UpdateVersionInput } from '@meritpass/contracts';
import { requireOrgMember } from '@/server/authz';
import { ApiError, json, parseJson, route } from '@/server/http';
import { getVersionFull, updateVersion } from '@/server/services/assessments';

type P = { params: Promise<{ vId: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 17–18
export const GET = route<P>(async (_req, { params }) => {
  const s = await requireOrgMember();
  return json(await getVersionFull(s, uuid((await params).vId)));
});

export const PATCH = route<P>(async (req, { params }) => {
  const s = await requireOrgMember();
  const input = await parseJson(req, UpdateVersionInput);
  return json(await updateVersion(s, uuid((await params).vId), input as never));
});
