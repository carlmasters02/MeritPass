import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getSession } from '@/server/authz';
import { SignOutButton } from '@/components/forms/sign-out-button';

export async function AppHeader() {
  const [t, locale, session] = await Promise.all([getTranslations('common'), getLocale(), getSession()]);
  const other = locale === 'en' ? 'ja' : 'en';
  const demo = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
  return (
    <header className="border-b border-border bg-surface">
      {demo && <p className="bg-warning-50 px-4 py-1 text-center text-[13px] text-warning">{t('demoBadge')}</p>}
      <nav aria-label="Primary" className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="font-semibold text-ink-900">{t('appName')}</Link>
        <div className="flex items-center gap-4">
          <Link href="/" locale={other} lang={other} className="text-primary underline">
            {other === 'ja' ? '日本語' : 'English'}
          </Link>
          {session ? (
            <>
              <Link href="/dashboard" className="text-primary underline">Dashboard</Link>
              <SignOutButton label={t('signOut')} />
            </>
          ) : (
            <Link href="/auth/sign-in" className="text-primary underline">{t('signIn')}</Link>
          )}
        </div>
      </nav>
    </header>
  );
}
