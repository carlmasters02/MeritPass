import { BarChart3, Briefcase, Building2, ClipboardCheck, Database, FileText, IdCard, LayoutGrid, LogOut, Plus, RotateCcw, Search, Users } from 'lucide-react';
import { LinkButton } from '@/components/ui/primitives';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getMyOrg, getSession } from '@/server/authz';
import { SignOutButton } from '@/components/forms/sign-out-button';
import { NavLink } from './nav-link';
import { LanguageSwitch } from './language-switch';
import { Wordmark } from './wordmark';
import { LegalFooter } from './legal-footer';
import { transitionTexts } from '@/i18n/transition-texts';
import { EMPLOYER_LOCALES } from '@/i18n/routing';

// Designer prototype layout: dark sidebar (lockup, workspace card, nav, sign-out), sticky white header, canvas work area.
export async function AppShell({ children }: { children: React.ReactNode }) {
  const [t, tt, locale, session] = await Promise.all([getTranslations('shell'), getTranslations('transition'), getLocale(), getSession()]);
  const switchTexts = await transitionTexts(session?.accountType === 'student' ? undefined : EMPLOYER_LOCALES);
  const org = session?.accountType === 'employer' ? await getMyOrg(session) : null;
  let orgName: string | null = null;
  if (org && session) {
    const { data } = await session.db.from('organizations').select('name, name_ja').eq('id', org.orgId).maybeSingle();
    orgName = locale === 'ja' && data?.name_ja ? data.name_ja : data?.name ?? null;
  }
  const nav = session?.accountType === 'employer'
    ? [{ href: '/employer', label: t('navDashboard'), icon: <LayoutGrid aria-hidden className="size-4.5" />, exact: true },
       { href: '/employer/opportunities', label: t('navOpportunities'), icon: <Briefcase aria-hidden className="size-4.5" /> },
       { href: '/employer/applicants', label: t('navApplicants'), icon: <Users aria-hidden className="size-4.5" />, also: ['/employer/applications'] },
       { href: '/employer/assessments', label: t('navAssessments'), icon: <ClipboardCheck aria-hidden className="size-4.5" /> },
       { href: '/employer/company', label: t('navCompany'), icon: <Building2 aria-hidden className="size-4.5" /> }]
    : session?.accountType === 'student'
      ? [{ href: '/student', label: t('navApplications'), icon: <FileText aria-hidden className="size-4.5" />, exclude: ['/student/identity'] },
         { href: '/student/identity', label: t('navName'), icon: <IdCard aria-hidden className="size-4.5" /> }]
      : session?.accountType === 'admin'
        ? [{ href: '/admin', label: t('navUsage'), icon: <BarChart3 aria-hidden className="size-4.5" />, exact: true },
           { href: '/admin/datasets', label: t('navDatasets'), icon: <Database aria-hidden className="size-4.5" /> },
           { href: '/admin/demo', label: t('navDemo'), icon: <RotateCcw aria-hidden className="size-4.5" /> }]
        : [{ href: '/dashboard', label: t('navHome'), icon: <LayoutGrid aria-hidden className="size-4.5" /> }];
  const demo = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
  const { data: me } = session ? await session.db.from('profiles').select('display_name').eq('id', session.userId).maybeSingle() : { data: null };
  const initials = (me?.display_name?.trim() || session?.accountType || '?').slice(0, 1).toUpperCase();

  return (
    <div className="min-h-dvh bg-page lg:grid lg:grid-cols-[var(--mp-sidebar-width)_minmax(0,1fr)]">
      <aside className="bg-sidebar text-sidebar-text lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-3 lg:h-20 lg:px-7 lg:py-0">
          <Link href="/dashboard" className="rounded-control"><Wordmark tone="light" /></Link>
          <div className="lg:hidden"><SignOutButton label={t('signOut')} leavingLabel={tt('signingOut')} compact onDark /></div>
        </div>
        {orgName && (
          <div className="mx-5 mb-6 hidden items-center gap-3 rounded-control border border-sidebar-raise bg-sidebar-raise p-3 lg:flex">
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-primary-tint text-xs font-extrabold text-primary-strong">{orgName.slice(0, 1)}</span>
            <span className="min-w-0"><span className="block truncate text-sm font-semibold text-on-primary">{orgName}</span><span className="block text-xs text-sidebar-muted">{t('workspace')}</span></span>
          </div>
        )}
        <nav aria-label={t('primaryNav')} className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible lg:px-4 lg:pb-0">
          {nav.map((n) => <NavLink key={n.href} href={n.href} icon={n.icon} label={n.label} exact={'exact' in n && !!n.exact} also={'also' in n ? n.also : undefined} exclude={'exclude' in n ? n.exclude : undefined} />)}
        </nav>
        <div className="mt-auto hidden space-y-3 px-4 pb-5 lg:block">
          {demo && <p className="rounded-control bg-caution-tint px-3 py-2 text-xs font-semibold text-caution-ink">{t('demo')}</p>}
          <SignOutButton label={t('signOut')} leavingLabel={tt('signingOut')} icon={<LogOut aria-hidden className="size-4.5" />} onDark />
        </div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-line bg-paper/90 px-4 py-3 backdrop-blur-xl sm:px-8 lg:h-20 lg:flex-nowrap lg:py-0">
          {session?.accountType === 'employer' && org && (
            <form action={`/${locale}/employer/search`} role="search" className="relative order-last w-full min-w-0 sm:order-none sm:w-auto sm:max-w-md sm:flex-1">
              <label htmlFor="q" className="sr-only">{t('search')}</label>
              <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input id="q" name="q" type="search" placeholder={t('searchPlaceholder')} className="h-10 w-full rounded-control bg-canvas pl-10 pr-4 text-sm text-ink transition placeholder:text-muted focus:bg-paper focus:outline-2 focus:outline-sidebar-active" />
            </form>
          )}
          {orgName && (
            <p className="flex min-w-0 items-center gap-2 text-sm text-muted lg:hidden">
              <span>{t('workspace')}</span>
              <span className="truncate font-semibold text-ink">{orgName}</span>
            </p>
          )}
          <div className="ml-auto flex items-center gap-2">
            <LanguageSwitch mode={session?.accountType === 'student' ? 'student' : 'employer'} label={t('language')} texts={switchTexts} />
            {session?.accountType === 'employer' && org && (
              <LinkButton href="/employer/opportunities/new" variant="primary"><Plus aria-hidden className="size-4" />{t('newOpportunity')}</LinkButton>
            )}
            {session && <span aria-hidden className="ml-1 grid size-10 place-items-center rounded-control bg-[linear-gradient(135deg,var(--mp-primary-ring),var(--mp-sidebar-active))] text-sm font-bold text-on-primary">{initials}</span>}
          </div>
        </header>
        <main id="main" className="mx-auto max-w-[var(--mp-content-max)] px-4 pb-16 pt-7 sm:px-8 md:pt-9">{children}</main>
        <LegalFooter />
      </div>
    </div>
  );
}
