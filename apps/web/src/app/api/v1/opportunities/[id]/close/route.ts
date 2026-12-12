import { z } from 'zod';
import { requireOrgMember } from '@/server/authz';
import { ApiError, json, route } from '@/server/http';
import { closeOpportunity } from '@/server/services/opportunities';

type P = { params: Promise<{ id: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 10
export const POST = route<P>(async (_req, { params }) => {
  const s = await requireOrgMember();
  return json(await closeOpportunity(s, uuid((await params).id)));
});
