import { getFormatter, getTranslations } from 'next-intl/server';
import { ChevronRight, Sparkles, Timer } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { requireOrgMember } from '@/server/authz';
import { guardPage } from '@/server/guards';
import { listOrgAssessments } from '@/server/services/employer-overview';
import { Chip, PageHeader, Panel } from '@/components/ui/primitives';
import { EmptyState } from '@/components/ui/illustrations';

export default async function AssessmentsPage() {
  await guardPage('employer');
  const s = await requireOrgMember();
  const [t, fmt, rows] = await Promise.all([getTranslations('asmList'), getFormatter(), listOrgAssessments(s)]);
  return (
    <>
      <PageHeader title={t('title')} meta={t('subtitle')} />
      {rows.length === 0 ? <EmptyState title={t('emptyTitle')} body={t('emptyBody')} /> : (
        <Panel>
          <ul className="space-y-2">
            {rows.map((v) => (
              <li key={v.id}>
                <Link href={`/employer/opportunities/${v.opportunityId}/assessment`} className="group flex flex-wrap items-center gap-x-6 gap-y-2 rounded-card bg-paper p-4 hover:outline hover:outline-[1.5px] hover:outline-ink">
                  <span className="min-w-0 flex-1 basis-60"><span className="block font-bold text-ink">{v.opportunityTitle}</span>
                    <span className="text-xs text-muted">{t('version', { n: v.version, date: fmt.dateTime(new Date(v.publishedAt ?? v.createdAt), { dateStyle: 'medium' }) })}</span></span>
                  <span className="inline-flex items-center gap-1.5 text-sm text-text"><Timer aria-hidden className="size-4" />{t('minutes', { n: v.timeLimit })}</span>
                  <span className="text-sm text-text">{t('items', { n: v.items })}</span>
                  {v.aiGenerated ? <Chip tone="primary" icon={<Sparkles aria-hidden className="size-3" />}>{t('ai')}</Chip> : <Chip>{t('template')}</Chip>}
                  <Chip tone={v.status === 'published' ? 'positive' : 'caution'}>{t(`status.${v.status}` as never)}</Chip>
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
