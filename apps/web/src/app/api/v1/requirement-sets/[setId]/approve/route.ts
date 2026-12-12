import { z } from 'zod';
import { ApproveSetInput } from '@meritpass/contracts';
import { requireOrgMember } from '@/server/authz';
import { ApiError, json, parseJson, route } from '@/server/http';
import { approveRequirementSet } from '@/server/services/requirements';

type P = { params: Promise<{ setId: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 14 (FR-ANL-05)
export const POST = route<P>(async (req, { params }) => {
  const s = await requireOrgMember();
  await parseJson(req, ApproveSetInput);
  return json(await approveRequirementSet(s, uuid((await params).setId)));
});
