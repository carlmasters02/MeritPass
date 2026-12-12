import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { guardPage, homeFor } from '@/server/guards';

export default async function DashboardRouter() {
  const session = await guardPage();
  redirect({ href: await homeFor(session), locale: await getLocale() });
}
