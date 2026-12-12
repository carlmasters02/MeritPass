import { z } from 'zod';
import { CreateShareLinkInput } from '@meritpass/contracts';
import { requireOrgMember } from '@/server/authz';
import { ApiError, json, parseJson, route } from '@/server/http';
import { enforceRateLimit } from '@/server/rate-limit';
import { createShareLink, listShareLinks } from '@/server/services/share-links';

type P = { params: Promise<{ id: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 24 — the full URL is returned once; only a hint is stored.
export const POST = route<P>(async (req, { params }) => {
  const s = await requireOrgMember();
  const input = await parseJson(req, CreateShareLinkInput);
  await enforceRateLimit('linkCreate', s.orgId);
  return json(await createShareLink(s, uuid((await params).id), input.expiresInDays), 201);
});

export const GET = route<P>(async (_req, { params }) => {
  const s = await requireOrgMember();
  return json({ items: await listShareLinks(s, uuid((await params).id)) });
});
