'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Bot, Check, CircleCheck, FileText, Languages, Sparkles, Timer, Trash2, TriangleAlert } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { apiPatch, apiPost } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, Card, Chip, LinkButton, Notice, Panel, SectionTitle } from '@/components/ui/primitives';
import { FormError, TextArea } from '@/components/ui/form';
import { ProvenanceBadge, type Provenance } from '@/components/ui/signals';

type Txt = { en?: string; ja?: string };
export interface AssessmentDTO {
  versionId: string; opportunityId: string; status: 'draft' | 'published' | 'retired'; timeLimit: number; instructions: string; source: Provenance;
  aiToolsPolicy: 'allowed' | 'not_allowed';
  coverage: { name: string; essential: boolean; items: number }[];
  sections: { id: string; title: string; kind: string; stimulus: string; items: {
    id: string; type: string; prompt: string; promptRaw: Txt; policy: string; competency: string; points: number; maxChars: number | null;
    options: { id: string; text: string; raw: Txt; correct: boolean }[] | null; correct: string[];
    rubric: { id: string; key: string; description: string; raw: { key: string; description: Txt | null; levels: { score: number; descriptor: Txt | null }[] }; levels: { score: number; descriptor: string }[] }[];
  }[] }[];
}

export function GenerateCard({ opportunityId, competencies, lastError }: { opportunityId: string; competencies: { name: string; essential: boolean }[]; lastError: string | null }) {
  const t = useTranslations('asm');
  const te = useTranslations('errors');
  const router = useRouter();
  const [pending, setPending] = useState<null | 'ai' | 'template'>(null);
  const [error, setError] = useState<string | null>(null);
  const go = async (mode: 'ai' | 'template') => {
    setPending(mode); setError(null);
    const r = await apiPost(`/opportunities/${opportunityId}/assessment-drafts`, { mode, targetMinutes: 35 });
    if (!r.ok) { setPending(null); setError(te(r.code as never)); return; }
    router.refresh();
    setTimeout(() => setPending(null), 1500); // the page swaps to progress; if the run already ended, re-enable
  };
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Panel>
        <SectionTitle>{t('generateTitle')}</SectionTitle>
        <Card className="space-y-4">
          <p className="max-w-[65ch] text-base text-ink">{t('generateBody')}</p>
          <ul className="flex flex-wrap gap-1.5">{competencies.map((c) => <Chip key={c.name} tone={c.essential ? 'primary' : 'neutral'}>{c.name}</Chip>)}</ul>
          <ul className="space-y-1.5 text-sm text-text">
            {(['practical', 'language', 'rubric', 'review'] as const).map((k) => <li key={k} className="flex gap-2"><Check aria-hidden className="mt-0.5 size-4 shrink-0 text-positive-ink" />{t(`promise.${k}`)}</li>)}
          </ul>
        </Card>
      </Panel>
      <div className="space-y-3">
        <FormError message={error ?? (lastError ? t('lastFailed') : null)} />
        <Button variant="primary" className="w-full" disabled={!!pending} onClick={() => go('ai')}><Sparkles aria-hidden className="size-4" />{pending === 'ai' ? t('starting') : t('generate')}</Button>
        <Button variant="secondary" className="w-full" disabled={!!pending} onClick={() => go('template')}><FileText aria-hidden className="size-4" />{t('useTemplate')}</Button>
        <p className="text-xs text-muted">{t('templateNote')}</p>
      </div>
    </div>
  );
}

export function AssessmentEditor({ data }: { data: AssessmentDTO }) {
  const t = useTranslations('asm');
  const tp = useTranslations('provenance');
  const te = useTranslations('errors');
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const draft = data.status === 'draft';
  const uncovered = data.coverage.filter((c) => c.essential && c.items === 0);
  const total = data.sections.reduce((a, s) => a + s.items.length, 0);
  const provLabels = { ai: tp('ai'), live: tp('live'), mock: tp('mock'), recorded: tp('recorded'), template: tp('template') };

  const call = async (fn: () => Promise<{ ok: boolean; code?: string }>, after?: () => void) => {
    setPending(true); setError(null);
    const r = await fn();
    setPending(false);
    if (!r.ok) setError(te((r as { code: string }).code as never)); else after?.();
    router.refresh();
  };
  const publish = () => call(() => apiPost(`/assessment-versions/${data.versionId}/publish`, {}), () => router.push(`/employer/opportunities/${data.opportunityId}/share`));

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-6">
        <Panel>
          <SectionTitle action={<ProvenanceBadge source={data.source} labels={provLabels} />}>{draft ? t('draftTitle', { n: total }) : t('publishedTitle', { n: total })}</SectionTitle>
          <Card className="flex flex-wrap items-center gap-x-8 gap-y-2">
            <p className="flex items-center gap-2 text-sm text-ink"><Timer aria-hidden className="size-4" /><span className="font-bold">{t('minutes', { n: data.timeLimit })}</span></p>
            <p className="max-w-[60ch] flex-1 text-sm text-text">{data.instructions}</p>
          </Card>
          {/* D-20261214-2: the employer's rule on AI tools. Candidates see it and pledge to follow it before starting. */}
          <Card className="mt-3 space-y-2">
            {draft ? (
              <fieldset className="space-y-2">
                <legend className="flex items-center gap-2 text-sm font-semibold text-ink"><Bot aria-hidden className="size-4" />{t('aiPolicy.title')}</legend>
                <div className="flex flex-wrap gap-x-6 gap-y-1">
                  {(['not_allowed', 'allowed'] as const).map((p) => (
                    <label key={p} className="flex items-center gap-2 py-1 text-sm text-ink">
                      <input type="radio" name="ai-tools-policy" value={p} checked={data.aiToolsPolicy === p} disabled={pending}
                        className="size-4 accent-[var(--mp-primary)]"
                        onChange={() => call(() => apiPatch(`/assessment-versions/${data.versionId}`, { aiToolsPolicy: p }))} />
                      {t(`aiPolicy.${p}`)}
                    </label>
                  ))}
                </div>
                <p className="text-xs text-muted">{t('aiPolicy.hint')}</p>
              </fieldset>
            ) : (
              <p className="flex items-center gap-2 text-sm text-ink"><Bot aria-hidden className="size-4" />{t('aiPolicy.title')}: <span className="font-semibold">{t(`aiPolicy.${data.aiToolsPolicy}`)}</span></p>
            )}
          </Card>
        </Panel>
        {data.sections.map((sec, si) => (
          <Panel key={sec.id} aria-labelledby={`sec-${sec.id}`}>
            <SectionTitle id={`sec-${sec.id}`}>{t('section', { n: si + 1, title: sec.title })}</SectionTitle>
            {sec.stimulus && (
              <Card className="mb-3">
                <p className="mb-2 text-xs font-semibold text-muted">{t(`stimulus.${sec.kind}` as never)}</p>
                <div className={cn(sec.kind === 'log' ? 'mono-log' : 'prose-plain text-sm', 'rounded-control bg-canvas p-3 text-ink')}>{sec.stimulus}</div>
              </Card>
            )}
            <ol className="space-y-3">
              {sec.items.map((it) => (
                <li key={it.id}>
                  <Card className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <p className="min-w-0 flex-1 basis-80 font-semibold text-ink">{it.prompt}</p>
                      <div className="flex flex-wrap gap-1.5">
                        <Chip tone="primary">{it.competency}</Chip>
                        <Chip>{t(`type.${it.type}` as never)}</Chip>
                        {it.policy === 'required:ja' && <Chip tone="caution" icon={<Languages aria-hidden className="size-3" />}>{t('answerInJa')}</Chip>}
                      </div>
                    </div>
                    {it.options && (
                      <ul className="grid gap-1.5 sm:grid-cols-2">
                        {it.options.map((o) => (
                          <li key={o.id} className={cn('flex items-start gap-2 rounded-control px-3 py-2 text-sm', o.correct ? 'bg-positive-tint text-ink' : 'bg-canvas text-text')}>
                            {o.correct ? <CircleCheck aria-label={t('correct')} className="mt-0.5 size-4 shrink-0 text-positive-ink" /> : <span className="inline-block size-4 shrink-0" />}{o.text}
                          </li>
                        ))}
                      </ul>
                    )}
                    {it.rubric.length > 0 && (
                      <details className="rounded-control bg-canvas p-3">
                        <summary className="cursor-pointer text-sm font-semibold text-ink">{t('rubric', { n: it.rubric.length })}</summary>
                        <div className="mt-3 space-y-3">
                          {it.rubric.map((r) => (
                            <div key={r.id}>
                              <p className="text-sm font-semibold text-ink">{r.description}</p>
                              <ol className="mt-1 grid gap-1 sm:grid-cols-4">
                                {r.levels.map((l) => <li key={l.score} className="rounded-control bg-paper p-2 text-xs text-text"><span className="block font-bold text-ink">{t('level', { n: l.score })}</span>{l.descriptor}</li>)}
                              </ol>
                            </div>
                          ))}
                        </div>
                      </details>
                    )}
                    {draft && (editing === it.id ? (
                      <PromptEditor item={it} versionId={data.versionId} onDone={() => { setEditing(null); router.refresh(); }} />
                    ) : (
                      <div className="flex gap-2">
                        <Button size="sm" variant="quiet" onClick={() => setEditing(it.id)}>{t('editText')}</Button>
                        <Button size="sm" variant="quiet" disabled={pending} onClick={() => call(() => fetch(`/api/v1/assessment-versions/${data.versionId}/items/${it.id}`, { method: 'DELETE' }).then((r) => ({ ok: r.ok, code: 'INTERNAL' })))}>
                          <Trash2 aria-hidden className="size-4" />{t('remove')}
                        </Button>
                      </div>
                    ))}
                  </Card>
                </li>
              ))}
            </ol>
          </Panel>
        ))}
      </div>
      <aside className="min-w-0 space-y-6 xl:sticky xl:top-6 xl:self-start">
        <Panel aria-labelledby="cov">
          <SectionTitle id="cov">{t('coverage')}</SectionTitle>
          <ul className="space-y-1.5">
            {data.coverage.map((c) => (
              <li key={c.name} className="flex items-center justify-between gap-3 rounded-control bg-paper px-3 py-2 text-sm">
                <span className="min-w-0 text-ink">{c.name}{!c.essential && <span className="ml-1 text-xs text-muted">({t('preferred')})</span>}</span>
                {c.items > 0 ? <Chip className="shrink-0 whitespace-nowrap" tone="positive" icon={<Check aria-hidden className="size-3" />}>{t('items', { n: c.items })}</Chip>
                  : <Chip className="shrink-0 whitespace-nowrap" tone={c.essential ? 'attention' : 'neutral'} icon={c.essential ? <TriangleAlert aria-hidden className="size-3" /> : undefined}>{t('noItems')}</Chip>}
              </li>
            ))}
          </ul>
        </Panel>
        {draft ? (
          <Card className="space-y-3 outline-ink">
            {uncovered.length > 0 && <Notice tone="attention" title={t('uncoveredTitle')}>{t('uncoveredBody')}</Notice>}
            <FormError message={error} />
            <Button variant="primary" className="w-full" disabled={pending || uncovered.length > 0} onClick={publish}>{t('publish')}</Button>
            <p className="text-xs text-muted">{t('publishNote')}</p>
          </Card>
        ) : (
          <Card className="space-y-3 bg-positive-tint">
            <p className="flex items-center gap-2 font-semibold text-ink"><CircleCheck aria-hidden className="size-5 text-positive-ink" />{t('published')}</p>
            <LinkButton href={`/employer/opportunities/${data.opportunityId}/share`} variant="primary" className="w-full">{t('toShare')}</LinkButton>
          </Card>
        )}
      </aside>
    </div>
  );
}

function PromptEditor({ item, versionId, onDone }: { item: AssessmentDTO['sections'][number]['items'][number]; versionId: string; onDone: () => void }) {
  const t = useTranslations('asm');
  const te = useTranslations('errors');
  const [en, setEn] = useState(item.promptRaw.en ?? '');
  const [ja, setJa] = useState(item.promptRaw.ja ?? '');
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    const body = {
      prompt: { en: en || undefined, ja: ja || undefined }, type: item.type,
      options: item.options ? item.options.map((o) => ({ id: o.id, text: o.raw })) : null,
      correctOptionIds: item.options ? item.correct : null,
      rubric: item.options ? null : item.rubric.map((r) => ({ key: r.raw.key, description: r.raw.description ?? {}, levels: r.raw.levels.map((l) => ({ score: l.score, descriptor: l.descriptor ?? {} })) })),
      maxChars: item.options ? null : item.maxChars,
    };
    const res = await fetch(`/api/v1/assessment-versions/${versionId}/items/${item.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) { const j = await res.json().catch(() => null); setError(te((j?.error?.code ?? 'INTERNAL') as never)); return; }
    onDone();
  };
  return (
    <div className="space-y-2 rounded-control border border-line p-3">
      <FormError message={error} />
      <TextArea id={`en-${item.id}`} label={t('promptEn')} value={en} onChange={(e) => setEn(e.target.value)} className="min-h-16" />
      <TextArea id={`ja-${item.id}`} label={t('promptJa')} value={ja} onChange={(e) => setJa(e.target.value)} className="min-h-16" />
      <div className="flex gap-2"><Button size="sm" variant="primary" onClick={save}>{t('saveText')}</Button><Button size="sm" variant="quiet" onClick={onDone}>{t('cancel')}</Button></div>
    </div>
  );
}
