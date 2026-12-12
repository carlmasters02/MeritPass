import { z } from 'zod';
import { UpdateOpportunityInput } from '@meritpass/contracts';
import { requireOrgMember } from '@/server/authz';
import { ApiError, json, parseJson, route } from '@/server/http';
import { getOpportunity, updateOpportunity } from '@/server/services/opportunities';

type P = { params: Promise<{ id: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 9
export const GET = route<P>(async (_req, { params }) => {
  const s = await requireOrgMember();
  return json(await getOpportunity(s, uuid((await params).id)));
});

export const PATCH = route<P>(async (req, { params }) => {
  const s = await requireOrgMember();
  const input = await parseJson(req, UpdateOpportunityInput);
  return json(await updateOpportunity(s, uuid((await params).id), input));
});
