import { BarChart3, Briefcase, Building2, ClipboardCheck, Database, FileText, IdCard, LayoutGrid, LogOut, Plus, RotateCcw, Search, Users } from 'lucide-react';
import { LinkButton } from '@/components/ui/primitives';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getMyOrg, getSession } from '@/server/authz';
import { SignOutButton } from '@/components/forms/sign-out-button';
import { NavLink } from './nav-link';
import { LanguageSwitch } from './language-switch';
import { Wordmark } from './wordmark';

// Reference layout: icon-over-label sidebar on the canvas, white work area, top bar with workspace and primary action.
export async function AppShell({ children }: { children: React.ReactNode }) {
  const [t, locale, session] = await Promise.all([getTranslations('shell'), getLocale(), getSession()]);
  const org = session?.accountType === 'employer' ? await getMyOrg(session) : null;
  let orgName: string | null = null;
  if (org && session) {
    const { data } = await session.db.from('organizations').select('name, name_ja').eq('id', org.orgId).maybeSingle();
    orgName = locale === 'ja' && data?.name_ja ? data.name_ja : data?.name ?? null;
  }
  const nav = session?.accountType === 'employer'
    ? [{ href: '/employer', label: t('navDashboard'), icon: <LayoutGrid aria-hidden className="size-5" />, exact: true },
       { href: '/employer/opportunities', label: t('navOpportunities'), icon: <Briefcase aria-hidden className="size-5" /> },
       { href: '/employer/applicants', label: t('navApplicants'), icon: <Users aria-hidden className="size-5" />, also: ['/employer/applications'] },
       { href: '/employer/assessments', label: t('navAssessments'), icon: <ClipboardCheck aria-hidden className="size-5" /> },
       { href: '/employer/company', label: t('navCompany'), icon: <Building2 aria-hidden className="size-5" /> }]
    : session?.accountType === 'student'
      ? [{ href: '/student', label: t('navApplications'), icon: <FileText aria-hidden className="size-5" />, exclude: ['/student/identity'] },
         { href: '/student/identity', label: t('navName'), icon: <IdCard aria-hidden className="size-5" /> }]
      : session?.accountType === 'admin'
        ? [{ href: '/admin', label: t('navUsage'), icon: <BarChart3 aria-hidden className="size-5" />, exact: true },
           { href: '/admin/datasets', label: t('navDatasets'), icon: <Database aria-hidden className="size-5" /> },
           { href: '/admin/demo', label: t('navDemo'), icon: <RotateCcw aria-hidden className="size-5" /> }]
        : [{ href: '/dashboard', label: t('navHome'), icon: <LayoutGrid aria-hidden className="size-5" /> }];
  const demo = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
  const { data: me } = session ? await session.db.from('profiles').select('display_name').eq('id', session.userId).maybeSingle() : { data: null };
  const initials = (me?.display_name?.trim() || session?.accountType || '?').slice(0, 1).toUpperCase();

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[var(--mp-sidebar-width)_1fr] md:bg-[linear-gradient(to_right,var(--mp-canvas)_var(--mp-sidebar-width),var(--mp-paper)_var(--mp-sidebar-width))]">
      <aside className="bg-canvas md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:items-stretch md:py-6">
        <div className="flex items-center justify-between px-4 py-3 md:block md:px-3 md:py-0">
          <Link href="/dashboard" className="block rounded-control px-1 md:flex md:justify-center"><Wordmark className="h-9 md:h-12" /></Link>
          <div className="md:hidden"><SignOutButton label={t('signOut')} compact /></div>
        </div>
        <nav aria-label={t('primaryNav')} className="flex gap-1 overflow-x-auto px-3 pb-3 md:mt-10 md:flex-col md:gap-3 md:overflow-visible md:pb-0">
          {nav.map((n) => <NavLink key={n.href} href={n.href} icon={n.icon} label={n.label} exact={'exact' in n && !!n.exact} also={'also' in n ? n.also : undefined} exclude={'exclude' in n ? n.exclude : undefined} />)}
        </nav>
        <div className="mt-auto hidden flex-col items-center gap-3 px-3 md:flex">
          {demo && <p className="rounded-control bg-caution-tint px-2 py-1 text-center text-[0.6875rem] font-semibold leading-tight text-caution-ink">{t('demo')}</p>}
          <SignOutButton label={t('signOut')} icon={<LogOut aria-hidden className="size-5" />} />
        </div>
      </aside>
      <div className="min-w-0">
        <header className="flex flex-wrap items-center justify-end gap-3 px-4 pt-4 sm:px-8 md:pt-6">
          {session?.accountType === 'employer' && org && (
            <form action={`/${locale}/employer/search`} role="search" className="relative order-last w-full min-w-0 sm:order-none sm:w-auto sm:flex-1 sm:max-w-md">
              <label htmlFor="q" className="sr-only">{t('search')}</label>
              <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input id="q" name="q" type="search" placeholder={t('searchPlaceholder')} className="h-10 w-full rounded-control bg-canvas pl-9 pr-3 text-sm text-ink placeholder:text-muted hover:bg-primary-wash" />
            </form>
          )}
          {orgName && (
            <p className="mr-auto flex min-w-0 items-center gap-2 text-sm text-muted">
              <span>{t('workspace')}</span>
              <span className="inline-flex min-w-0 items-center gap-2 rounded-control bg-canvas px-2.5 py-1.5 font-semibold text-ink">
                <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-[6px] bg-primary-tint text-[0.6875rem] font-bold">{orgName.slice(0, 1)}</span>
                <span className="truncate">{orgName}</span>
              </span>
            </p>
          )}
          <LanguageSwitch mode={session?.accountType === 'student' ? 'student' : 'employer'} label={t('language')} />
          {session?.accountType === 'employer' && org && (
            <LinkButton href="/employer/opportunities/new" variant="primary" className="order-first sm:order-none">{t('newOpportunity')}<Plus aria-hidden className="size-4" /></LinkButton>
          )}
          {session && <span aria-hidden className="grid size-9 place-items-center rounded-control bg-primary-tint font-bold text-ink outline-ink">{initials}</span>}
        </header>
        <main id="main" className="mx-auto max-w-[var(--mp-content-max)] px-4 pb-16 pt-6 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
