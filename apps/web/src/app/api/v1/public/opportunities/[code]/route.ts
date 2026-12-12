import { publicRoute } from '@/server/authz';
import { ApiError, json, route } from '@/server/http';
import { enforceRateLimit, ipHash } from '@/server/rate-limit';
import { getPublicOpportunity } from '@/server/privileged/public-opportunity';
import { hashShareCode } from '@/server/services/share-links';

type P = { params: Promise<{ code: string }> };

// API 26 — public, allow-listed DTO; invalid/revoked/closed are indistinguishable (404).
export const GET = route<P>(async (req, { params }) => {
  publicRoute();
  await enforceRateLimit('publicLinkView', ipHash(req));
  const { code } = await params;
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(code)) throw new ApiError('NOT_FOUND');
  const dto = await getPublicOpportunity(hashShareCode(code));
  if (!dto) throw new ApiError('NOT_FOUND');
  return json(dto);
});
