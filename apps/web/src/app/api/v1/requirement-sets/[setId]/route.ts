import { z } from 'zod';
import { RequirementSetEdit } from '@meritpass/contracts';
import { requireOrgMember } from '@/server/authz';
import { ApiError, json, parseJson, route } from '@/server/http';
import { saveRequirementDecisions } from '@/server/services/requirements';

type P = { params: Promise<{ setId: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 13
export const PUT = route<P>(async (req, { params }) => {
  const s = await requireOrgMember();
  const input = await parseJson(req, RequirementSetEdit);
  return json(await saveRequirementDecisions(s, uuid((await params).setId), input));
});
