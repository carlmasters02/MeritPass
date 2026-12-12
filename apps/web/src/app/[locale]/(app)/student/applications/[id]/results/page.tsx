import { notFound } from 'next/navigation';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { Quote } from 'lucide-react';
import { guardPage } from '@/server/guards';
import { ApiError } from '@/server/http';
import { getResults } from '@/server/services/applications';
import { Card, Notice, PageHeader, Panel } from '@/components/ui/primitives';
import { LevelChip, type Level } from '@/components/ui/signals';
import { ReviewRequestForm } from '@/components/student/review-request-form';

type Txt = { en?: string; ja?: string } | null;

// FR-RES-01/02: visible only after the employer completed human review (RLS + server check). No overall score.
export default async function ResultsPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await guardPage('student');
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const res = await getResults(session, id).catch((e) => { if (e instanceof ApiError) return null; throw e; });
  const [t, tl, locale, fmt] = await Promise.all([getTranslations('results'), getTranslations('levels'), getLocale(), getFormatter()]);
  if (!res) {
    return (<><PageHeader title={t('title')} backHref={`/student/applications/${id}`} backLabel={t('back')} /><Notice title={t('notYetTitle')}>{t('notYetBody')}</Notice></>);
  }
  const pick = (x: Txt) => (x ? (locale === 'ja' ? x.ja ?? x.en : x.en ?? x.ja) ?? '' : '');
  const open = res.reviewRequests.find((r) => r.status === 'open');
  return (
    <>
      <PageHeader title={t('title')} backHref={`/student/applications/${id}`} backLabel={t('back')} meta={t('released', { date: fmt.dateTime(new Date(res.releasedAt), { dateStyle: 'medium' }) })} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel aria-labelledby="comp">
          <h2 id="comp" className="mb-1 text-lg font-bold">{t('byCompetency')}</h2>
          <p className="mb-4 max-w-[65ch] text-sm text-text">{t('intro')}</p>
          <ul className="space-y-3">
            {res.competencies.map((c) => (
              <li key={pick(c.name)}>
                <Card className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0"><h3 className="text-md font-bold">{pick(c.name)}</h3><p className="text-sm text-text">{pick(c.description)}</p></div>
                    <LevelChip level={c.level as Level} label={tl(c.level as Level)} />
                  </div>
                  {c.evidence.length > 0 ? (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-muted">{t('yourWords')}</p>
                      {c.evidence.map((e, i) => (
                        <div key={i} className="rounded-control bg-canvas p-3">
                          {e.criterion && <p className="mb-1 text-xs font-semibold text-ink">{pick(e.criterion as Txt)}</p>}
                          <ul className="space-y-1">{e.quotes.map((q) => <li key={q} className="flex gap-1.5 text-sm text-ink"><Quote aria-hidden className="mt-1 size-3 shrink-0 text-primary-strong" />{q}</li>)}</ul>
                        </div>
                      ))}
                    </div>
                  ) : <p className="text-sm text-muted">{t('choiceOnly')}</p>}
                </Card>
              </li>
            ))}
          </ul>
        </Panel>
        <aside className="min-w-0 space-y-4">
          <Card className="space-y-2">
            <h2 className="text-md font-bold">{t('meaningTitle')}</h2>
            <ul className="space-y-2">
              {(['demonstrated', 'partially_demonstrated', 'not_demonstrated', 'insufficient_evidence'] as const).map((l) => (
                <li key={l} className="space-y-1"><LevelChip level={l} label={tl(l)} /><p className="text-xs text-text">{t(`meaning.${l}`)}</p></li>
              ))}
            </ul>
            <p className="pt-2 text-xs text-muted">{t('limits')}</p>
          </Card>
          <ReviewRequestForm applicationId={id} openRequest={!!open} resolvedNote={res.reviewRequests.find((r) => r.status === 'resolved')?.resolution_note ?? null} />
        </aside>
      </div>
    </>
  );
}
