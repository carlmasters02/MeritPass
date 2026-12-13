import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getSession } from '@/server/authz';
import { Wordmark } from '@/components/layout/wordmark';
import { LanguageSwitch } from '@/components/layout/language-switch';
import { transitionTexts } from '@/i18n/transition-texts';
import { LegalFooter } from '@/components/layout/legal-footer';

export default async function PublicLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [t, tm, session, switchTexts] = await Promise.all([getTranslations('shell'), getTranslations('langMenu'), getSession(), transitionTexts()]);
  const demo = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
  return (
    <div className="min-h-dvh bg-page">
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex h-20 max-w-[var(--mp-content-max)] items-center justify-between gap-4 px-4 sm:px-8">
          <Link href="/" className="rounded-control"><Wordmark /></Link>
          <nav aria-label={t('primaryNav')} className="flex items-center gap-2">
            <LanguageSwitch mode="student" label={t('language')} texts={switchTexts} groups={{ both: tm('groupBoth'), students: tm('groupStudents') }} />
            <Link href={session ? '/dashboard' : '/auth/sign-in'} className="rounded-control border border-line px-3.5 py-2 text-sm font-semibold text-ink transition hover:border-primary-ring hover:bg-canvas">
              {session ? t('openApp') : t('signIn')}
            </Link>
          </nav>
        </div>
      </header>
      <main id="main" className="mp-fade-in mx-auto max-w-[var(--mp-content-max)] px-4 pb-16 pt-8 sm:px-8 md:pt-12">{children}</main>
      <LegalFooter demo={demo} className="border-t border-line pt-5" />
    </div>
  );
}
