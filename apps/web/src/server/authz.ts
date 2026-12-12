import 'server-only';
import { cache } from 'react';
import { createUserClient } from '@/server/db/user-client';
import { ApiError } from '@/server/http';

// §18.4 — every route handler calls exactly one of these first (enforced by scripts/check-api-authz.mjs).

export type AccountType = 'student' | 'employer' | 'admin';
export interface Session {
  userId: string;
  accountType: AccountType;
  locale: 'en' | 'ja';
  isDemo: boolean;
  db: Awaited<ReturnType<typeof createUserClient>>;
}
export interface OrgSession extends Session {
  orgId: string;
  orgRole: 'owner' | 'recruiter';
}

/** Loads the verified session (server round-trip validates the JWT) and the profile row. Null if none. */
export const getSession = cache(async (): Promise<Session | null> => {
  const db = await createUserClient();
  const { data, error } = await db.auth.getUser();
  if (error || !data.user) return null;
  const { data: profile } = await db
    .from('profiles')
    .select('account_type, ui_locale, is_demo, deactivated_at, deleted_at')
    .eq('id', data.user.id)
    .single();
  if (!profile || profile.deactivated_at || profile.deleted_at) return null;
  return {
    userId: data.user.id,
    accountType: profile.account_type as AccountType,
    locale: profile.ui_locale as 'en' | 'ja',
    isDemo: profile.is_demo,
    db,
  };
});

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) throw new ApiError('UNAUTHENTICATED');
  return s;
}

export async function requireStudent(): Promise<Session> {
  const s = await requireSession();
  if (s.accountType !== 'student') throw new ApiError('FORBIDDEN');
  return s;
}

export async function requireEmployer(): Promise<Session> {
  const s = await requireSession();
  if (s.accountType !== 'employer') throw new ApiError('FORBIDDEN');
  return s;
}

export async function requireAdmin(): Promise<Session> {
  const s = await requireSession();
  if (s.accountType !== 'admin') throw new ApiError('FORBIDDEN');
  return s;
}

/** Returns the employer's organization membership, or null if they have not created one yet (FR-AUTH-03). */
export async function getMyOrg(s: Session): Promise<{ orgId: string; orgRole: 'owner' | 'recruiter' } | null> {
  const { data } = await s.db.from('organization_members').select('org_id, role').eq('user_id', s.userId).maybeSingle();
  return data ? { orgId: data.org_id, orgRole: data.role } : null;
}

/** 404 (not 403) when the caller is not a member, so org existence is not leaked. */
export async function requireOrgMember(orgId?: string): Promise<OrgSession> {
  const s = await requireEmployer();
  const m = await getMyOrg(s);
  if (!m || (orgId && m.orgId !== orgId)) throw new ApiError('NOT_FOUND');
  return { ...s, ...m };
}

export async function requireOrgOwner(orgId?: string): Promise<OrgSession> {
  const s = await requireOrgMember(orgId);
  if (s.orgRole !== 'owner') throw new ApiError('FORBIDDEN');
  return s;
}

/** Application access: student owner, or member of the owning org for non-draft applications (RLS mirrors this). */
export async function requireApplicationAccess(appId: string, as: 'student' | 'employer') {
  const s = as === 'student' ? await requireStudent() : await requireOrgMember();
  const { data } = await s.db
    .from('applications')
    .select('id, org_id, student_id, status, opportunity_id, assessment_version_id')
    .eq('id', appId)
    .maybeSingle();
  if (!data) throw new ApiError('NOT_FOUND');
  if (as === 'student' && data.student_id !== s.userId) throw new ApiError('NOT_FOUND');
  if (as === 'employer' && (data.org_id !== (s as OrgSession).orgId || data.status === 'draft')) {
    throw new ApiError('NOT_FOUND');
  }
  return { session: s, application: data };
}

/** Public routes declare intent explicitly so the CI authz check can tell them apart from forgotten checks. */
export function publicRoute(): void {}

/** Cron routes: Vercel Cron sends `Authorization: Bearer CRON_SECRET` (API 52). */
export async function requireCron(req: Request): Promise<void> {
  const { cronAuthorized } = await import('@/server/privileged/cron');
  const { env } = await import('@/server/env');
  if (!cronAuthorized(req.headers.get('authorization'), env().CRON_SECRET)) throw new ApiError('UNAUTHENTICATED');
}
