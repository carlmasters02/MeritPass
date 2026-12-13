import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { ArrowRight, Briefcase, ChevronRight, ClipboardCheck, FileSearch, MessageSquareWarning, Plus, ScanSearch, Sparkles, Users } from 'lucide-react';
import { Link, redirect } from '@/i18n/navigation';
import { getMyOrg, requireOrgMember } from '@/server/authz';
import { guardPage } from '@/server/guards';
import { employerOverview } from '@/server/services/employer-overview';
import { Chip, LinkButton, Panel, SectionTitle } from '@/components/ui/primitives';

// Employer home (designer prototype layout): greeting, dark "needs attention" hero, count tiles, roles and applicants.
// Counts only — no scores, indexes or rankings (protected requirements).
export default async function EmployerDashboard() {
  const session = await guardPage('employer');
  if (!(await getMyOrg(session))) redirect({ href: '/employer/onboarding', locale: await getLocale() });
  const s = await requireOrgMember();
  const [t, tr, fmt, o, { data: me }] = await Promise.all([
    getTranslations('dash'), getTranslations('review'), getFormatter(), employerOverview(s),
    s.db.from('profiles').select('display_name').eq('id', s.userId).maybeSingle(),
  ]);
  const runAnalysisHref = o.needsAnalysis[0] ? `/employer/opportunities/${o.needsAnalysis[0].id}` : o.pendingRequirements[0] ? `/employer/opportunities/${o.pendingRequirements[0].id}/requirements` : '/employer/opportunities/new';
  const reviewHref = o.attention.firstReviewId ? `/employer/applications/${o.attention.firstReviewId}` : '/employer/applicants';
  const attention = [
    { n: o.attention.reviewsWaiting, label: t('att.reviews', { n: o.attention.reviewsWaiting }), href: reviewHref, icon: <Users aria-hidden className="size-4" /> },
    { n: o.attention.requirementReviews, label: t('att.requirements', { n: o.attention.requirementReviews }), href: o.pendingRequirements[0] ? `/employer/opportunities/${o.pendingRequirements[0].id}/requirements` : '/employer/opportunities', icon: <ScanSearch aria-hidden className="size-4" /> },
    { n: o.attention.openRequests, label: t('att.requests', { n: o.attention.openRequests }), href: '/employer/applicants', icon: <MessageSquareWarning aria-hidden className="size-4" /> },
    { n: o.attention.drafts, label: t('att.drafts', { n: o.attention.drafts }), href: runAnalysisHref, icon: <FileSearch aria-hidden className="size-4" /> },
  ].filter((a) => a.n > 0);
  const [first, ...rest] = attention;
  const tiles = [
    { n: o.active.length, label: t('active'), href: '/employer/opportunities', icon: <Briefcase aria-hidden className="size-4.5" />, tone: 'bg-primary-tint text-primary-strong' },
    { n: o.attention.reviewsWaiting, label: t('readyToReview'), href: reviewHref, icon: <Users aria-hidden className="size-4.5" />, tone: 'bg-positive-tint text-positive-ink' },
    { n: o.pendingRequirements.length, label: t('pendingReq'), href: o.pendingRequirements[0] ? `/employer/opportunities/${o.pendingRequirements[0].id}/requirements` : '/employer/opportunities', icon: <ScanSearch aria-hidden className="size-4.5" />, tone: 'bg-caution-tint text-caution-ink' },
    { n: o.assessmentDrafts.length, label: t('drafts'), href: '/employer/assessments', icon: <ClipboardCheck aria-hidden className="size-4.5" />, tone: 'bg-neutral-tint text-muted' },
  ];
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.045em]">{me?.display_name ? t('welcomeName', { name: me.display_name }) : t('welcome')}</h1>
          <p className="mt-2 max-w-[60ch] text-sm text-muted">{t('welcomeBody')}</p>
        </div>
        <LinkButton href="/employer/opportunities/new" variant="primary"><Plus aria-hidden className="size-4" />{t('qa.create')}</LinkButton>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1.08fr)_minmax(0,1.92fr)]">
        <section aria-labelledby="att" className="relative overflow-hidden rounded-panel bg-hero p-6 text-on-primary shadow-hero">
          <div aria-hidden className="pointer-events-none absolute -right-12 -top-16 size-52 rounded-full bg-[var(--mp-hero-glow)] blur-3xl" />
          <div className="relative flex h-full min-h-52 flex-col gap-5">
            <h2 id="att" className="flex items-center gap-2 text-xs font-bold text-hero-text"><Sparkles aria-hidden className="size-3.5" />{t('attention')}</h2>
            {first ? (
              <Link href={first.href} className="group mt-auto flex items-end justify-between gap-4 rounded-control">
                <span className="text-xl font-bold leading-tight tracking-[-0.03em] text-on-primary">{first.label}</span>
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-paper text-primary-strong transition group-hover:translate-x-1"><ArrowRight aria-hidden className="size-5" /></span>
              </Link>
            ) : <p className="mt-auto text-lg font-semibold text-on-primary">{t('allClear')}</p>}
            {rest.length > 0 && (
              <ul className="space-y-1 border-t border-sidebar-raise pt-3">
                {rest.map((a) => (
                  <li key={a.label}>
                    <Link href={a.href} className="flex items-center gap-2.5 rounded-control py-1 text-sm text-hero-text transition hover:text-on-primary">
                      {a.icon}<span className="min-w-0 flex-1">{a.label}</span><ChevronRight aria-hidden className="size-4" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
        <ul className="grid gap-3 sm:grid-cols-2">
          {tiles.map((x) => (
            <li key={x.label}>
              <Link href={x.href} className="group flex h-full items-center gap-4 rounded-panel border border-line bg-paper px-5 py-4 shadow-card transition duration-300 hover:-translate-y-0.5 hover:border-primary-ring hover:shadow-raised">
                <span className={`grid size-10 shrink-0 place-items-center rounded-control ${x.tone}`}>{x.icon}</span>
                <span className="min-w-0 flex-1 text-sm font-bold text-text">{x.label}</span>
                <strong className="text-lg tracking-[-0.03em] text-ink">{x.n}</strong>
                <ChevronRight aria-hidden className="size-4 text-line-strong transition group-hover:translate-x-0.5 group-hover:text-primary-strong" />
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1.42fr)_minmax(0,0.78fr)]">
        <Panel aria-labelledby="active">
          <SectionTitle id="active" action={<Link href="/employer/opportunities" className="text-sm font-semibold text-primary-strong hover:underline">{t('seeAll')}</Link>}>{t('active')}</SectionTitle>
          <OppList t={t} fmt={fmt} items={o.active} empty={t('noActive')} to={(id) => `/employer/opportunities/${id}/applicants`} />
          <div className="mt-5 grid gap-2 sm:grid-cols-3">
            {[{ href: '/employer/opportunities/new', label: t('qa.create'), icon: <Plus aria-hidden className="size-3.5" /> },
              { href: runAnalysisHref, label: t('qa.analyze'), icon: <ScanSearch aria-hidden className="size-3.5" /> },
              { href: reviewHref, label: t('qa.review'), icon: <Users aria-hidden className="size-3.5" /> }].map((q) => (
              <Link key={q.label} href={q.href} className="group flex items-center gap-2.5 rounded-control bg-canvas px-3 py-3 text-sm font-bold text-ink transition hover:bg-primary-tint hover:text-primary-strong">
                <span className="grid size-7 place-items-center rounded-[8px] bg-paper text-primary-strong shadow-card">{q.icon}</span>{q.label}
                <ArrowRight aria-hidden className="ml-auto size-3.5 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
              </Link>
            ))}
          </div>
        </Panel>
        <Panel aria-labelledby="recent">
          <SectionTitle id="recent" action={<Link href="/employer/applicants" className="text-sm font-semibold text-primary-strong hover:underline">{t('seeAll')}</Link>}>{t('recent')}</SectionTitle>
          {o.recentApplicants.length === 0 ? <p className="rounded-card bg-canvas p-4 text-sm text-muted">{t('noApplicants')}</p> : (
            <ul className="divide-y divide-line-soft">
              {o.recentApplicants.map((a) => (
                <li key={a.id}>
                  <Link href={`/employer/applications/${a.id}`} className="group flex flex-wrap items-center gap-2 py-3 transition hover:text-primary-strong">
                    <span className="min-w-0 basis-40 flex-1"><span className="block font-semibold text-ink group-hover:text-primary-strong">{a.legalName}</span><span className="block truncate text-xs text-muted">{a.opportunityTitle}</span></span>
                    {a.reviewed ? <Chip tone="positive">{t('reviewed')}</Chip> : a.evaluationStatus && ['completed', 'partial'].includes(a.evaluationStatus) ? <Chip tone="caution">{t('readyToReview')}</Chip> : <Chip>{t('scoring')}</Chip>}
                    <Chip tone="primary">{tr(`status.${a.status}` as never)}</Chip>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

type Tr = Awaited<ReturnType<typeof getTranslations<'dash'>>>;
type Fmt = Awaited<ReturnType<typeof getFormatter>>;
function OppList({ items, empty, to, t, fmt }: { items: { id: string; title: string; applicants: number; updatedAt: string }[]; empty: string; to: (id: string) => string; t: Tr; fmt: Fmt }) {
  if (items.length === 0) return <p className="rounded-card bg-canvas p-4 text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-2">
      {items.slice(0, 5).map((x) => (
        <li key={x.id}>
          <Link href={to(x.id)} className="group flex items-center gap-3 rounded-card bg-paper p-3.5 transition hover:border-primary-ring hover:bg-primary-wash">
            <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-ink">{x.title}</span>
              <span className="text-xs text-muted">{t('updated', { date: fmt.dateTime(new Date(x.updatedAt), { dateStyle: 'medium' }) })}</span></span>
            <span className="text-sm text-text">{t('applicants', { n: x.applicants })}</span>
            <ChevronRight aria-hidden className="size-4 text-muted group-hover:text-ink" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
