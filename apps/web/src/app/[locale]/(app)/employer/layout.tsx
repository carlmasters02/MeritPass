import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { isEmployerLocale } from '@/i18n/routing';
import { getSession } from '@/server/authz';

// Employer screens are Japanese and English only; any other language falls back to the user's remembered one (default ja).
export default async function EmployerLocaleGuard({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  if (!isEmployerLocale(locale)) {
    const s = await getSession();
    redirect({ href: '/employer', locale: s?.locale ?? 'ja' });
  }
  return children;
}
