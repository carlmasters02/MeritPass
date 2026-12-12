import { z } from 'zod';
import { requireOrgMember } from '@/server/authz';
import { ApiError, route } from '@/server/http';
import { revokeShareLink } from '@/server/services/share-links';

type P = { params: Promise<{ linkId: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 25
export const POST = route<P>(async (_req, { params }) => {
  const s = await requireOrgMember();
  await revokeShareLink(s, uuid((await params).linkId));
  return new Response(null, { status: 204 });
});
