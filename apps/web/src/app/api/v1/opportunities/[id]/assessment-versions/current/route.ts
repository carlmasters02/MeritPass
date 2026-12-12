import { z } from 'zod';
import { requireOrgMember } from '@/server/authz';
import { ApiError, json, route } from '@/server/http';
import { getCurrentDraftOrPublished } from '@/server/services/assessments';
import { getOpportunity } from '@/server/services/opportunities';

type P = { params: Promise<{ id: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// Latest draft or published version for an opportunity (editor entry point).
export const GET = route<P>(async (_req, { params }) => {
  const s = await requireOrgMember();
  const opp = await getOpportunity(s, uuid((await params).id));
  const v = await getCurrentDraftOrPublished(s, opp.id);
  if (!v) throw new ApiError('NOT_FOUND');
  return json(v);
});
