import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { ChevronRight, Users } from 'lucide-react';
import { Link, redirect } from '@/i18n/navigation';
import { getMyOrg, requireOrgMember } from '@/server/authz';
import { guardPage } from '@/server/guards';
import { listOpportunities } from '@/server/services/opportunities';
import { Chip, LinkButton, PageHeader, Panel } from '@/components/ui/primitives';
import { EmptyState } from '@/components/ui/illustrations';
import { Plus } from 'lucide-react';

const TONE: Record<string, 'neutral' | 'primary' | 'positive' | 'caution'> = {
  draft: 'neutral', requirements_review: 'caution', requirements_approved: 'primary', assessment_draft: 'primary', published: 'positive', closed: 'neutral',
};

export default async function OpportunitiesPage() {
  const session = await guardPage('employer');
  if (!(await getMyOrg(session))) redirect({ href: '/employer/onboarding', locale: await getLocale() });
  const s = await requireOrgMember();
  const [t, fmt, items] = await Promise.all([getTranslations('employer'), getFormatter(), listOpportunities(s)]);
  return (
    <>
      <PageHeader title={t('oppsTitle')} meta={t('subtitle')} actions={<LinkButton href="/employer/opportunities/new" variant="primary">{t('create')}<Plus aria-hidden className="size-4" /></LinkButton>} />
      {items.length === 0 ? (
        <EmptyState title={t('emptyTitle')} body={t('emptyBody')}
          action={<LinkButton href="/employer/opportunities/new" variant="primary">{t('startFirst')}<Plus aria-hidden className="size-4" /></LinkButton>} />
      ) : (
        <Panel>
          <ul className="space-y-2">
            {items.map((o) => (
              <li key={o.id}>
                <Link href={`/employer/opportunities/${o.id}`} className="group flex flex-wrap items-center gap-x-6 gap-y-2 rounded-card bg-paper p-4 hover:outline hover:outline-[1.5px] hover:outline-ink">
                  <span className="min-w-0 flex-1 basis-60">
                    <span className="block font-bold text-ink">{o.title}</span>
                    <span className="text-xs text-muted">{t('updated', { date: fmt.dateTime(new Date(o.updated_at), { dateStyle: 'medium' }) })}</span>
                  </span>
                  <Chip tone={TONE[o.status] ?? 'neutral'}>{t(`status.${o.status}` as never)}</Chip>
                  <span className="inline-flex w-28 items-center gap-1.5 text-sm text-text"><Users aria-hidden className="size-4" />{t('applicants', { n: o.applicationCount })}</span>
                  <ChevronRight aria-hidden className="size-4 text-muted group-hover:text-ink" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
