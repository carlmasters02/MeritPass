import { getFormatter, getTranslations } from 'next-intl/server';
import { ChevronRight, CircleCheck, Clock, Flag, MessageSquareWarning } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { requireOrgMember } from '@/server/authz';
import { guardPage } from '@/server/guards';
import { listOrgApplicants } from '@/server/services/employer-overview';
import { Chip, PageHeader, Panel } from '@/components/ui/primitives';
import { EmptyState } from '@/components/ui/illustrations';

// All applicants across the organization's opportunities (sidebar "Applicants"). Newest first; never ranked by score.
export default async function OrgApplicantsPage() {
  await guardPage('employer');
  const s = await requireOrgMember();
  const [t, tr, fmt, rows] = await Promise.all([getTranslations('applicants'), getTranslations('review'), getFormatter(), listOrgApplicants(s)]);
  return (
    <>
      <PageHeader title={t('title')} meta={t('subtitle')} />
      {rows.length === 0 ? <EmptyState title={t('emptyTitle')} body={t('emptyBody')} /> : (
        <Panel>
          <ul className="space-y-2">
            {rows.map((r) => (
              <li key={r.id}>
                <Link href={`/employer/applications/${r.id}`} className="group grid items-center gap-3 rounded-card bg-paper p-4 hover:outline hover:outline-[1.5px] hover:outline-ink md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto]">
                  <span className="min-w-0"><span className="block font-bold text-ink">{r.legalName}</span>
                    <span className="text-xs text-muted">{r.submittedAt ? t('submitted', { date: fmt.dateTime(new Date(r.submittedAt), { dateStyle: 'medium' }) }) : ''}</span></span>
                  <span className="min-w-0 truncate text-sm text-text">{r.opportunityTitle}</span>
                  <span className="flex flex-wrap gap-1.5">
                    {r.reviewed ? <Chip tone="positive" icon={<CircleCheck aria-hidden className="size-3" />}>{t('reviewed')}</Chip>
                      : !r.evaluationStatus || ['queued', 'running'].includes(r.evaluationStatus) ? <Chip icon={<Clock aria-hidden className="size-3" />}>{t('scoring')}</Chip>
                      : r.needsReview ? <Chip tone="caution" icon={<Flag aria-hidden className="size-3" />}>{t('flags')}</Chip> : <Chip>{t('notReviewed')}</Chip>}
                    {r.openRequest && <Chip tone="attention" icon={<MessageSquareWarning aria-hidden className="size-3" />}>{t('request')}</Chip>}
                  </span>
                  <span className="flex items-center gap-3"><Chip tone="primary">{tr(`status.${r.status}` as never)}</Chip><ChevronRight aria-hidden className="size-4 text-muted group-hover:text-ink" /></span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
