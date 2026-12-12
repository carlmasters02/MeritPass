import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { ArrowRight, ChevronRight, ClipboardCheck, FileSearch, MessageSquareWarning, Plus, ScanSearch, Users } from 'lucide-react';
import { Link, redirect } from '@/i18n/navigation';
import { getMyOrg, requireOrgMember } from '@/server/authz';
import { guardPage } from '@/server/guards';
import { employerOverview } from '@/server/services/employer-overview';
import { Chip, LinkButton, Panel, SectionTitle } from '@/components/ui/primitives';
import { StampDoodle } from '@/components/ui/illustrations';

// Design brief screen 1: employer home after login.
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
  return (
    <div className="space-y-6">
      <Panel className="grid grid-cols-[minmax(0,1fr)] items-center gap-6 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="space-y-4">
          <div>
            <h1 className="text-xl font-extrabold tracking-[-0.015em]">{me?.display_name ? t('welcomeName', { name: me.display_name }) : t('welcome')}</h1>
            <p className="mt-1 max-w-[60ch] text-base text-text">{t('welcomeBody')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <LinkButton href="/employer/opportunities/new" variant="primary"><Plus aria-hidden className="size-4" />{t('qa.create')}</LinkButton>
            <LinkButton href={runAnalysisHref} variant="secondary"><ScanSearch aria-hidden className="size-4" />{t('qa.analyze')}</LinkButton>
            <LinkButton href={reviewHref} variant="secondary"><Users aria-hidden className="size-4" />{t('qa.review')}</LinkButton>
          </div>
        </div>
        <StampDoodle className="hidden h-36 w-auto md:block" />
      </Panel>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Panel aria-labelledby="att">
            <SectionTitle id="att">{t('attention')}</SectionTitle>
            {attention.length === 0 ? <p className="rounded-card bg-paper p-4 text-sm text-muted">{t('allClear')}</p> : (
              <ul className="space-y-2">
                {attention.map((a) => (
                  <li key={a.label}>
                    <Link href={a.href} className="group flex items-center gap-3 rounded-card bg-paper p-3 outline-ink hover:bg-primary-wash">
                      <span className="grid size-8 place-items-center rounded-control bg-caution-tint text-ink">{a.icon}</span>
                      <span className="min-w-0 flex-1 font-semibold text-ink">{a.label}</span>
                      <ArrowRight aria-hidden className="size-4 text-ink" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel aria-labelledby="active">
            <SectionTitle id="active" action={<Link href="/employer/opportunities" className="text-sm font-semibold text-primary-strong hover:underline">{t('seeAll')}</Link>}>{t('active')}</SectionTitle>
            <OppList t={t} fmt={fmt} items={o.active} empty={t('noActive')} to={(id) => `/employer/opportunities/${id}/applicants`} />
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel aria-labelledby="recent">
            <SectionTitle id="recent" action={<Link href="/employer/applicants" className="text-sm font-semibold text-primary-strong hover:underline">{t('seeAll')}</Link>}>{t('recent')}</SectionTitle>
            {o.recentApplicants.length === 0 ? <p className="rounded-card bg-paper p-4 text-sm text-muted">{t('noApplicants')}</p> : (
              <ul className="space-y-2">
                {o.recentApplicants.map((a) => (
                  <li key={a.id}>
                    <Link href={`/employer/applications/${a.id}`} className="group flex flex-wrap items-center gap-3 rounded-card bg-paper p-3 hover:outline hover:outline-[1.5px] hover:outline-ink">
                      <span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{a.legalName}</span><span className="block truncate text-xs text-muted">{a.opportunityTitle}</span></span>
                      {a.reviewed ? <Chip tone="positive">{t('reviewed')}</Chip> : a.evaluationStatus && ['completed', 'partial'].includes(a.evaluationStatus) ? <Chip tone="caution">{t('readyToReview')}</Chip> : <Chip>{t('scoring')}</Chip>}
                      <Chip tone="primary">{tr(`status.${a.status}` as never)}</Chip>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel aria-labelledby="pending">
            <SectionTitle id="pending">{t('pendingReq')}</SectionTitle>
            <OppList t={t} fmt={fmt} items={o.pendingRequirements} empty={t('noPendingReq')} to={(id) => `/employer/opportunities/${id}/requirements`} />
          </Panel>
          <Panel aria-labelledby="drafts">
            <SectionTitle id="drafts" action={<ClipboardCheck aria-hidden className="size-5 text-muted" />}>{t('drafts')}</SectionTitle>
            <OppList t={t} fmt={fmt} items={o.assessmentDrafts} empty={t('noDrafts')} to={(id) => `/employer/opportunities/${id}/assessment`} />
          </Panel>
        </div>
      </div>
    </div>
  );
}

type Tr = Awaited<ReturnType<typeof getTranslations<'dash'>>>;
type Fmt = Awaited<ReturnType<typeof getFormatter>>;
function OppList({ items, empty, to, t, fmt }: { items: { id: string; title: string; applicants: number; updatedAt: string }[]; empty: string; to: (id: string) => string; t: Tr; fmt: Fmt }) {
  if (items.length === 0) return <p className="rounded-card bg-paper p-4 text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-2">
      {items.slice(0, 5).map((x) => (
        <li key={x.id}>
          <Link href={to(x.id)} className="group flex items-center gap-3 rounded-card bg-paper p-3 hover:outline hover:outline-[1.5px] hover:outline-ink">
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
