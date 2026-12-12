import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { ChevronRight, CircleCheck, Clock, Flag, MessageSquareWarning } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { requireOrgMember } from '@/server/authz';
import { getOpportunity } from '@/server/services/opportunities';
import { listApplicants } from '@/server/services/review';
import { Chip, Panel } from '@/components/ui/primitives';
import { EmptyState } from '@/components/ui/illustrations';
import { EvidenceStrip, type Level } from '@/components/ui/signals';

// API 38 view. Listed in submission order — never sorted by any score (§3.2).
export default async function ApplicantsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireOrgMember();
  const [opp, t, tl, tr, fmt, locale] = await Promise.all([getOpportunity(s, id), getTranslations('applicants'), getTranslations('levels'), getTranslations('review'), getFormatter(), getLocale()]);
  const rows = await listApplicants(s, opp.id);
  if (!rows.length) return <EmptyState title={t('emptyTitle')} body={t('emptyBody')} />;
  const levelLabels = { demonstrated: tl('demonstrated'), partially_demonstrated: tl('partially_demonstrated'), not_demonstrated: tl('not_demonstrated'), insufficient_evidence: tl('insufficient_evidence') };
  const pick = (x: unknown) => { const o = x as { en?: string; ja?: string }; return (locale === 'ja' ? o?.ja ?? o?.en : o?.en ?? o?.ja) ?? ''; };
  return (
    <Panel>
      <p className="mb-3 text-sm text-text">{t('order')}</p>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/employer/applications/${r.id}`} className="group grid items-center gap-4 rounded-card bg-paper p-4 hover:outline hover:outline-[1.5px] hover:outline-ink md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.3fr)_auto_auto]">
              <span className="min-w-0">
                <span className="block font-bold text-ink">{r.legalName}</span>
                <span className="text-xs text-muted">{r.submittedAt ? t('submitted', { date: fmt.dateTime(new Date(r.submittedAt), { dateStyle: 'medium' }) }) : ''}</span>
              </span>
              <span className="min-w-0">
                {r.evaluation && ['completed', 'partial'].includes(r.evaluation.status)
                  ? <EvidenceStrip label={t('evidenceFor', { name: r.legalName })} levelLabels={levelLabels}
                      items={r.evaluation.levels.map((l) => ({ key: l.key, name: pick(l.name), level: l.level as Level, weight: 1, essential: l.essential }))} />
                  : <span className="inline-flex items-center gap-1.5 text-sm text-muted"><Clock aria-hidden className="size-4" />{t('scoring')}</span>}
              </span>
              <span className="flex flex-wrap gap-1.5">
                {r.evaluation?.humanReviewCompleted
                  ? <Chip tone="positive" icon={<CircleCheck aria-hidden className="size-3" />}>{t('reviewed')}</Chip>
                  : r.evaluation?.needsHumanReview ? <Chip tone="caution" icon={<Flag aria-hidden className="size-3" />}>{t('flags')}</Chip> : <Chip>{t('notReviewed')}</Chip>}
                {r.openReviewRequest && <Chip tone="attention" icon={<MessageSquareWarning aria-hidden className="size-3" />}>{t('request')}</Chip>}
              </span>
              <span className="flex items-center gap-3">
                <Chip tone={r.status === 'interview_invited' ? 'positive' : r.status === 'declined' ? 'neutral' : 'primary'}>{tr(`status.${r.status}` as never)}</Chip>
                <ChevronRight aria-hidden className="size-4 text-muted group-hover:text-ink" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
