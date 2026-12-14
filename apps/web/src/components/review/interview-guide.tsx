'use client';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { MessagesSquare, Quote, RefreshCw, Sparkles } from 'lucide-react';
import { apiPost } from '@/lib/api';
import { Button, Panel, SectionTitle } from '@/components/ui/primitives';
import { FormError } from '@/components/ui/form';
import { ProvenanceBadge, type Provenance } from '@/components/ui/signals';

type L = { en: string; ja: string };
export interface GuideDTO {
  questions: { itemIndex: number; itemPrompt: string; quote: string; question: L; lookFor: L }[];
  source: { provider: string; model: string | null; is_mock: boolean } | null;
}

// D-20261214-2: the assessment is unproctored, so understanding is verified in person. Suggested questions only;
// the employer decides what to ask, and the candidate never sees this panel.
export function InterviewGuide({ evaluationId, initial }: { evaluationId: string; initial: GuideDTO | null }) {
  const t = useTranslations('interviewGuide');
  const tp = useTranslations('provenance');
  const te = useTranslations('errors');
  const locale = useLocale();
  const [guide, setGuide] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pick = (x: L) => (locale === 'ja' ? x.ja : x.en);
  const source: Provenance | null = !guide?.source ? null : guide.source.provider === 'aiand' ? { kind: 'live', model: guide.source.model } : { kind: 'mock' };

  const draft = async () => {
    setPending(true); setError(null);
    const r = await apiPost<{ guide: GuideDTO }>(`/evaluations/${evaluationId}/interview-guide`, {});
    setPending(false);
    if (!r.ok) { setError(te(r.code as never)); return; }
    setGuide(r.data.guide);
  };

  return (
    <Panel aria-labelledby="interview-guide" className="mt-6">
      <SectionTitle id="interview-guide" action={source && <ProvenanceBadge source={source} labels={{ ai: tp('ai'), live: tp('live'), mock: tp('mock'), recorded: tp('recorded'), template: tp('template') }} />}>
        <span className="flex items-center gap-2"><MessagesSquare aria-hidden className="size-4.5" />{t('title')}</span>
      </SectionTitle>
      <p className="max-w-[72ch] text-sm text-text">{t('intro')}</p>
      {guide && (
        <ol className="mt-4 space-y-3">
          {guide.questions.map((q, i) => (
            <li key={i} className="space-y-2 rounded-card border border-line bg-paper p-4">
              <p className="text-xs font-semibold text-muted">{t('answer', { n: q.itemIndex + 1 })} · {q.itemPrompt}</p>
              <blockquote className="flex gap-2 text-sm text-text"><Quote aria-hidden className="mt-0.5 size-3.5 shrink-0 text-muted" /><span dir="auto">{q.quote}</span></blockquote>
              <p className="font-semibold text-ink">{pick(q.question)}</p>
              <p className="text-sm text-text"><span className="font-semibold">{t('lookFor')}</span> {pick(q.lookFor)}</p>
            </li>
          ))}
        </ol>
      )}
      <FormError message={error} />
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button variant={guide ? 'secondary' : 'primary'} disabled={pending} onClick={draft}>
          {guide ? <RefreshCw aria-hidden className="size-4" /> : <Sparkles aria-hidden className="size-4" />}
          {pending ? t('drafting') : guide ? t('redraft') : t('draft')}
        </Button>
        <p className="text-xs text-muted">{t('note')}</p>
      </div>
    </Panel>
  );
}
