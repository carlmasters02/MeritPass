import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { guardPage, homeFor } from '@/server/guards';

// Employers and admins land in their remembered language (Japanese by default); students keep the language they chose.
export default async function DashboardRouter() {
  const session = await guardPage();
  const current = await getLocale();
  const locale = session.accountType === 'student' ? current : session.locale;
  redirect({ href: await homeFor(session), locale });
}
