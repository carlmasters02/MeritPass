import 'server-only';
import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { getMyOrg, getSession, type AccountType, type Session } from '@/server/authz';

/** Page-level role guard (server components). Redirects instead of throwing; RLS remains the backstop. */
export async function guardPage(role?: AccountType): Promise<Session> {
  const [session, locale] = await Promise.all([getSession(), getLocale()]);
  if (!session) redirect({ href: '/auth/sign-in', locale });
  if (role && session!.accountType !== role) redirect({ href: '/dashboard', locale });
  return session!;
}

export async function homeFor(session: Session): Promise<string> {
  if (session.accountType === 'student') return '/student';
  if (session.accountType === 'admin') return '/admin';
  return (await getMyOrg(session)) ? '/employer' : '/employer/onboarding';
}
