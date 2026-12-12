import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import type { OrgSession } from '@/server/authz';
import { env } from '@/server/env';
import { ApiError, mapDbError } from '@/server/http';
import { getOpportunity } from './opportunities';

// API 24–25 (FR-SHR-01..03, §18.5): 128-bit random code shown once; only its SHA-256 is stored.
export const hashShareCode = (code: string) => createHash('sha256').update(`meritpass:share:${code}`).digest('hex');

export async function createShareLink(s: OrgSession, opportunityId: string, expiresInDays?: number) {
  const opp = await getOpportunity(s, opportunityId);
  if (opp.status !== 'published') throw new ApiError('INVALID_STATE');
  const code = randomBytes(16).toString('base64url');
  const { data, error } = await s.db.from('share_links').insert({
    opportunity_id: opp.id, org_id: s.orgId, code_hash: hashShareCode(code), code_hint: code.slice(-4), created_by: s.userId,
    expires_at: expiresInDays ? new Date(Date.now() + expiresInDays * 86_400_000).toISOString() : null,
  }).select('id, code_hint, expires_at, created_at').single();
  if (error) throw mapDbError(error);
  return { id: data.id, url: `${env().APP_BASE_URL}/o/${code}`, codeHint: data.code_hint, expiresAt: data.expires_at };
}

export async function listShareLinks(s: OrgSession, opportunityId: string) {
  await getOpportunity(s, opportunityId);
  const { data, error } = await s.db.from('share_links').select('id, code_hint, expires_at, revoked_at, created_at')
    .eq('opportunity_id', opportunityId).order('created_at', { ascending: false });
  if (error) throw mapDbError(error);
  return data ?? [];
}

export async function revokeShareLink(s: OrgSession, linkId: string) {
  const { data, error } = await s.db.from('share_links').update({ revoked_at: new Date().toISOString() })
    .eq('id', linkId).eq('org_id', s.orgId).is('revoked_at', null).select('id').maybeSingle();
  if (error) throw mapDbError(error);
  if (!data) throw new ApiError('NOT_FOUND');
}
