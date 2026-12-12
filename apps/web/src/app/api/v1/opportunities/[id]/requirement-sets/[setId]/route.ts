import { z } from 'zod';
import { requireOrgMember } from '@/server/authz';
import { ApiError, json, route } from '@/server/http';
import { getRequirementSet } from '@/server/services/requirements';

type P = { params: Promise<{ id: string; setId: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 12
export const GET = route<P>(async (_req, { params }) => {
  const s = await requireOrgMember();
  const p = await params;
  const set = await getRequirementSet(s, uuid(p.setId));
  if (set.opportunity_id !== uuid(p.id)) throw new ApiError('NOT_FOUND');
  return json(set);
});
