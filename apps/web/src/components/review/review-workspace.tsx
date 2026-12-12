'use client';
import { useMemo, useState, useTransition } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Check as CheckIcon, ChevronDown, CircleCheck, Clock, Flag, Lock, MailQuestion, Quote, Send, ThumbsUp, X } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { apiPost, apiPut } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, Card, Chip, Facts, Notice, Panel } from '@/components/ui/primitives';
import { Check, FormError, Select, TextArea } from '@/components/ui/form';
import { EvidenceStrip, LevelChip, ProvenanceBadge, type Level, type Provenance } from '@/components/ui/signals';
import { StampDoodle } from '@/components/ui/illustrations';

export interface ReviewDTO {
  applicationId: string; status: string; legalName: string; preferredName: string | null; representations: { kind: string; value: string }[];
  opportunityTitle: string; submittedAt: string | null; motivation: string | null; headline: string | null; skills: string[];
  languages: { languageCode: string; selfLevel: string; certificateName?: string | null; certificateLevel?: string | null }[];
  accommodationPct: number; attempt: { status: string; startedAt: string; submittedAt: string | null } | null;
  evaluation: { id: string; status: string; reviewReasons: string[]; completedAt: string | null; summary: string | null } | null;
  provenance: Provenance | null;
  remaining: { unreviewedCompetencies: string[]; unresolvedCriteria: string[] };
  reviewRequests: { id: string; reason: string; status: string }[];
  competencies: {
    id: string; name: string; description: string; essential: boolean; weight: number; level: Level; confidence: 'high' | 'medium' | 'low';
    evidenceViewed: boolean; hasOverride: boolean; review: { outcome: string; note: string | null } | null;
    items: {
      id: string; type: string; section: string; prompt: string; promptNote: string | null; policy: string; answerText: string | null;
      options: { id: string; text: string; selected: boolean; correct: boolean }[] | null;
      criteria: {
        scoreId: string; source: 'deterministic' | 'ai' | 'human_override'; label: string | null; score: number; max: number; runs: number[] | null;
        quotes: string[]; rationale: string; flags: string[]; confirmed: boolean; overrideReason: string | null; originalScore: number | null; descriptor: string | null;
      }[];
    }[];
  }[];
}

/** Marks verbatim evidence quotes inside the candidate's own answer (the hero of this screen). */
function Highlighted({ text, quotes }: { text: string; quotes: string[] }) {
  const parts = useMemo(() => {
    const qs = [...new Set(quotes.map((q) => q.trim()).filter((q) => q.length >= 3 && text.includes(q)))];
    if (!qs.length) return [{ t: text, q: false }];
    const re = new RegExp(`(${qs.map((q) => q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g');
    return text.split(re).filter(Boolean).map((t) => ({ t, q: qs.includes(t) }));
  }, [text, quotes]);
  return <p className="prose-plain text-base leading-relaxed text-ink">{parts.map((p, i) => p.q ? <mark key={i} className="rounded-[4px] bg-primary-tint px-0.5 text-ink">{p.t}</mark> : <span key={i}>{p.t}</span>)}</p>;
}

export function ReviewWorkspace({ data }: { data: ReviewDTO }) {
  const t = useTranslations('review');
  const tl = useTranslations('levels');
  const tf = useTranslations('flags');
  const tp = useTranslations('provenance');
  const te = useTranslations('errors');
  const fmt = useFormatter();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [answerIdx, setAnswerIdx] = useState(0);
  const [tab, setTab] = useState<'evidence' | 'candidate'>('evidence');

  const ev = data.evaluation;
  const reviewed = data.competencies.filter((c) => c.review).length;
  const openFlags = data.remaining.unresolvedCriteria.length;
  const done = !!ev?.completedAt;
  const levelLabels = { demonstrated: tl('demonstrated'), partially_demonstrated: tl('partially_demonstrated'), not_demonstrated: tl('not_demonstrated'), insufficient_evidence: tl('insufficient_evidence') };
  const provLabels = { ai: tp('ai'), live: tp('live'), mock: tp('mock'), recorded: tp('recorded'), template: tp('template') };
  const allItems = data.competencies.flatMap((c) => c.items.map((i) => ({ ...i, competency: c.name })));
  const current = allItems[answerIdx];

  const run = (fn: () => Promise<{ ok: boolean; code?: string }>) => start(async () => {
    setError(null);
    const r = await fn();
    if (!r.ok) setError(te((r as { code: string }).code as never));
    router.refresh();
  });

  async function toggle(c: ReviewDTO['competencies'][number]) {
    const next = open === c.id ? null : c.id;
    setOpen(next);
    if (next && ev && !done) {
      if (data.status === 'submitted') await apiPost(`/employer/applications/${data.applicationId}/status`, { to: 'under_review' });
      await apiPost(`/evaluations/${ev.id}/competencies/${c.id}/evidence-viewed`, {});
      router.refresh();
    }
  }

  if (!ev || !['completed', 'partial'].includes(ev.status)) {
    return (
      <Panel>
        <Notice tone="neutral" icon={<Clock className="size-5" />} title={ev?.status === 'failed' ? t('evalFailed') : t('evalPending')}>{t('evalPendingBody')}</Notice>
      </Panel>
    );
  }

  return (
    <div className="space-y-6">
      {error && <FormError message={error} />}
      {/* Row 1 — candidate, evidence strip, review progress, status (reference: profile / distribution / scores) */}
      <Panel aria-labelledby="cand">
        <div className="grid gap-3 lg:grid-cols-[1.4fr_1.3fr_1fr_1fr]">
          <Card>
            <h2 id="cand" className="text-md font-bold">{data.legalName}</h2>
            {data.representations.length > 0 && (
              <p className="mt-1 text-sm text-muted">{data.representations.map((r) => r.value).join(' / ')}</p>
            )}
            <div className="mt-3"><Facts items={[{ label: t('role'), value: data.opportunityTitle }, ...(data.submittedAt ? [{ label: t('submitted'), value: fmt.dateTime(new Date(data.submittedAt), { dateStyle: 'medium' }) }] : [])]} /></div>
          </Card>
          <Card>
            <p className="mb-3 text-sm font-semibold text-ink">{t('evidence')}</p>
            <EvidenceStrip label={t('evidence')} levelLabels={levelLabels}
              items={data.competencies.map((c) => ({ key: c.id, name: c.name, level: c.level, weight: c.weight, essential: c.essential }))} />
          </Card>
          <Card>
            <p className="mb-3 text-sm font-semibold text-ink">{t('progress')}</p>
            <div className="h-4 overflow-hidden rounded-[6px] bg-primary-tint outline-ink" role="progressbar" aria-valuemin={0} aria-valuemax={data.competencies.length} aria-valuenow={reviewed} aria-label={t('progress')}>
              <div className="h-full bg-primary" style={{ width: `${(reviewed / Math.max(1, data.competencies.length)) * 100}%` }} />
            </div>
            <p className="mt-2 text-sm font-semibold text-ink">{t('reviewedOf', { n: reviewed, total: data.competencies.length })}</p>
            {openFlags > 0 && !done && <p className="text-xs text-muted">{t('flagsOpen', { n: openFlags })}</p>}
          </Card>
          <Card>
            <p className="mb-2 text-sm font-semibold text-ink">{t('statusLabel')}</p>
            <p className="flex items-center gap-2 text-md font-bold text-ink">
              {done ? <CircleCheck aria-hidden className="size-5 text-positive-ink" /> : <Clock aria-hidden className="size-5 text-muted" />}
              {t(`status.${data.status}` as never)}
            </p>
            <p className="mt-1 text-xs text-muted">{done ? t('reviewDone') : t('reviewNotDone')}</p>
          </Card>
        </div>
      </Panel>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
        {/* Left — answers (reference: interview recording) */}
        <section aria-labelledby="answers" className="min-w-0 space-y-4">
          <h2 id="answers" className="text-lg font-bold">{t('answers')}</h2>
          <div className="overflow-hidden rounded-card outline-ink">
            {current && (
              <div className="bg-paper p-5">
                <p className="text-xs text-muted">{current.section}</p>
                <p className="mt-1 font-semibold text-ink">{current.prompt}</p>
                {current.promptNote && <p className="mt-1 text-xs text-muted">{t('translationNote')}: {current.promptNote}</p>}
                <div className="mt-4 min-h-28">
                  {current.options ? (
                    <ul className="space-y-1.5">
                      {current.options.map((o) => (
                        <li key={o.id} className={cn('flex items-start gap-2 rounded-control px-3 py-2 text-sm', o.selected ? 'bg-primary-tint text-ink outline-ink' : 'bg-canvas text-text')}>
                          <span className="mt-0.5 shrink-0">{o.selected ? <CheckIcon aria-label={t('selected')} className="size-4" /> : <span className="inline-block size-4" />}</span>
                          <span className="min-w-0 flex-1">{o.text}</span>
                          {o.correct && <Chip tone="positive" className="shrink-0">{t('key')}</Chip>}
                        </li>
                      ))}
                    </ul>
                  ) : current.answerText ? (
                    <Highlighted text={current.answerText} quotes={current.criteria.flatMap((c) => c.quotes)} />
                  ) : <p className="text-sm text-muted">{t('blank')}</p>}
                </div>
              </div>
            )}
            <nav aria-label={t('answerNav')} className="bg-primary px-4 py-3">
              <ol className="flex flex-wrap gap-1.5">
                {allItems.map((it, i) => (
                  <li key={it.id}>
                    <button type="button" onClick={() => setAnswerIdx(i)} aria-current={i === answerIdx ? 'true' : undefined}
                      className={cn('h-8 min-w-8 rounded-control px-2 text-sm font-bold', i === answerIdx ? 'bg-paper text-ink outline-ink' : 'text-on-primary hover:bg-primary-strong')}>
                      {t('itemShort', { n: i + 1 })}
                    </button>
                  </li>
                ))}
              </ol>
              {current && <p className="mt-2 text-xs text-on-primary">{t('assesses')}: {current.competency}</p>}
            </nav>
          </div>
          <Panel className="grid grid-cols-2 gap-3 2xl:grid-cols-4">
            {[
              { k: t('answered'), v: `${allItems.filter((i) => (i.options ? i.options.some((o) => o.selected) : !!i.answerText?.trim())).length}/${allItems.length}` },
              { k: t('competencies'), v: String(data.competencies.length) },
              { k: t('accommodation'), v: data.accommodationPct ? `+${data.accommodationPct}%` : t('none') },
              { k: t('attempt'), v: data.attempt?.status === 'expired_submitted' ? t('expired') : t('onTime') },
            ].map((s) => (
              <Card key={s.k} className="min-w-0 p-3 text-center sm:p-3">
                <p className="text-md font-bold leading-tight text-ink [overflow-wrap:anywhere]">{s.v}</p>
                <p className="mt-1 text-xs text-muted">{s.k}</p>
              </Card>
            ))}
          </Panel>
        </section>

        {/* Right — evidence and decision (reference: summary + submit your decision) */}
        <section aria-label={t('reviewArea')} className="min-w-0">
          <div role="tablist" aria-label={t('reviewArea')} className="mb-4 flex flex-wrap gap-1.5">
            {(['evidence', 'candidate'] as const).map((k) => (
              <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)}
                className={cn('h-9 rounded-control px-3.5 text-sm font-semibold', tab === k ? 'outline-ink bg-primary-tint text-ink' : 'text-text hover:bg-primary-wash')}>
                {t(`tab.${k}`)}
              </button>
            ))}
          </div>
          <Panel className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            {tab === 'evidence' ? (
              <div className="min-w-0 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-md font-bold">{t('byCompetency')}</h2>
                  {data.provenance && <ProvenanceBadge source={data.provenance} labels={provLabels} />}
                </div>
                {ev.reviewReasons.length > 0 && (
                  <Notice tone="caution" icon={<Flag className="size-4" />} title={t('needsReview')}>
                    {ev.reviewReasons.map((r) => tf(r as never)).join(', ')}
                  </Notice>
                )}
                <ul className="space-y-2">
                  {data.competencies.map((c) => (
                    <li key={c.id} className={cn('rounded-card bg-paper', open === c.id && 'outline-ink')}>
                      <h3>
                        <button type="button" onClick={() => toggle(c)} aria-expanded={open === c.id} aria-controls={`c-${c.id}`}
                          className="flex w-full items-start justify-between gap-3 rounded-card p-4 text-left">
                          <span className="min-w-0">
                            <span className="block font-semibold text-ink">{c.name}</span>
                            <span className="mt-2 flex flex-wrap items-center gap-1.5">
                              <LevelChip level={c.level} label={levelLabels[c.level]} />
                              <span className="text-xs text-muted">{t(`confidence.${c.confidence}`)}</span>
                              {!c.essential && <span className="text-xs text-muted">{t('optional')}</span>}
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-2">
                            {c.review ? <CircleCheck aria-label={t('reviewedLabel')} className="size-5 text-positive-ink" /> : <span className="text-xs font-semibold text-muted">{t('toReview')}</span>}
                            <ChevronDown aria-hidden className={cn('size-4 transition-transform', open === c.id && 'rotate-180')} />
                          </span>
                        </button>
                      </h3>
                      {open === c.id && (
                        <div id={`c-${c.id}`} className="space-y-4 border-t border-line px-4 pb-4 pt-3">
                          <p className="text-sm text-muted">{c.description}</p>
                          {c.items.map((it) => (
                            <div key={it.id} className="space-y-2">
                              <p className="text-sm font-semibold text-ink">{it.prompt}</p>
                              {it.answerText && (
                                <blockquote className="rounded-control bg-canvas p-3">
                                  <Highlighted text={it.answerText} quotes={it.criteria.flatMap((x) => x.quotes)} />
                                </blockquote>
                              )}
                              {it.criteria.map((cr) => <CriterionRow key={cr.scoreId} cr={cr} evalId={ev.id} locked={done || pending} run={run} />)}
                            </div>
                          ))}
                          {!done && <CompetencyReviewForm comp={c} evalId={ev.id} run={run} pending={pending} />}
                          {done && c.review && <p className="text-sm text-text"><span className="font-semibold">{t('yourReview')}:</span> {t(`outcome.${c.review.outcome}` as never)}{c.review.note ? ` — ${c.review.note}` : ''}</p>}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-muted">{t('limitations')}</p>
              </div>
            ) : (
              <div className="min-w-0 space-y-4">
                <Card>
                  <Facts items={[
                    { label: t('legalName'), value: data.legalName },
                    ...(data.preferredName ? [{ label: t('preferredName'), value: data.preferredName }] : []),
                    ...data.representations.map((r) => ({ label: t(`rep.${r.kind}` as never), value: r.value })),
                  ]} />
                </Card>
                {data.headline && <Card><p className="text-xs text-muted">{t('headline')}</p><p className="font-semibold text-ink">{data.headline}</p>
                  {data.skills.length > 0 && <p className="mt-2 flex flex-wrap gap-1.5">{data.skills.map((s) => <Chip key={s}>{s}</Chip>)}</p>}</Card>}
                {data.motivation && <Card><p className="text-xs text-muted">{t('motivation')}</p><p className="prose-plain text-sm text-ink">{data.motivation}</p></Card>}
                {data.reviewRequests.length > 0 && <Notice tone="caution" title={t('reviewRequest')}>{data.reviewRequests.map((q) => q.reason).join(' / ')}</Notice>}
              </div>
            )}
            <DecisionColumn data={data} done={done} reviewed={reviewed} openFlags={openFlags} run={run} pending={pending} />
          </Panel>
        </section>
      </div>
    </div>
  );
}

type Run = (fn: () => Promise<{ ok: boolean; code?: string }>) => void;

function CriterionRow({ cr, evalId, locked, run }: { cr: ReviewDTO['competencies'][number]['items'][number]['criteria'][number]; evalId: string; locked: boolean; run: Run }) {
  const t = useTranslations('review');
  const tf = useTranslations('flags');
  const [mode, setMode] = useState<'none' | 'confirm' | 'adjust'>('none');
  const [reason, setReason] = useState('evidence_supports_level');
  const [note, setNote] = useState('');
  const [score, setScore] = useState(String(Math.round(cr.score)));
  const flagged = cr.flags.length > 0 && cr.source !== 'human_override' && !cr.confirmed;
  return (
    <div className={cn('rounded-control p-3', flagged ? 'bg-caution-tint' : 'bg-canvas')}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink">{cr.label ?? t('choiceScore')}</p>
          {cr.descriptor && <p className="text-xs text-text">{cr.descriptor}</p>}
        </div>
        <p className="shrink-0 text-sm font-bold text-ink">
          {cr.source === 'deterministic' ? t('pointsOf', { n: cr.score, max: cr.max }) : t('levelOf', { n: cr.score, max: cr.max })}
        </p>
      </div>
      {cr.source === 'ai' && cr.runs && cr.runs.length === 2 && <p className="mt-1 text-xs text-muted">{t('twoPasses', { a: cr.runs[0] ?? 0, b: cr.runs[1] ?? 0 })}</p>}
      {cr.source === 'human_override' && <p className="mt-1 text-xs text-text">{t('adjustedFrom', { n: cr.originalScore ?? '-' })}: {cr.overrideReason}</p>}
      {cr.rationale && cr.source === 'ai' && <p className="mt-2 text-xs text-text"><span className="font-semibold">{t('aiRationale')}:</span> {cr.rationale}</p>}
      {cr.quotes.length > 0 && (
        <ul className="mt-2 space-y-1">{cr.quotes.map((q) => <li key={q} className="flex gap-1.5 text-xs text-ink"><Quote aria-hidden className="mt-0.5 size-3 shrink-0" />{q}</li>)}</ul>
      )}
      {cr.flags.length > 0 && (
        <p className="mt-2 flex flex-wrap gap-1.5">
          {cr.flags.map((f) => <Chip key={f} tone="caution" icon={<Flag aria-hidden className="size-3" />}>{tf(f as never)}</Chip>)}
          {cr.confirmed && <Chip tone="positive" icon={<CheckIcon aria-hidden className="size-3" />}>{t('confirmed')}</Chip>}
        </p>
      )}
      {!locked && cr.source !== 'human_override' && cr.source !== 'deterministic' && (
        <div className="mt-3 flex flex-wrap gap-2">
          {flagged && <Button size="sm" variant="secondary" onClick={() => setMode(mode === 'confirm' ? 'none' : 'confirm')} aria-expanded={mode === 'confirm'}>{t('confirmLevel')}</Button>}
          <Button size="sm" variant="quiet" onClick={() => setMode(mode === 'adjust' ? 'none' : 'adjust')} aria-expanded={mode === 'adjust'}>{t('adjustLevel')}</Button>
        </div>
      )}
      {mode === 'confirm' && (
        <form className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); run(() => apiPost(`/evaluations/${evalId}/criteria/${cr.scoreId}/confirm`, { reasonCode: reason, note: note || undefined })); setMode('none'); }}>
          <Select id={`r-${cr.scoreId}`} label={t('confirmReason')} value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="evidence_supports_level">{t('reason.evidence_supports_level')}</option>
            <option value="flag_not_material">{t('reason.flag_not_material')}</option>
            <option value="other">{t('reason.other')}</option>
          </Select>
          <TextArea id={`n-${cr.scoreId}`} label={t('note')} optional={reason === 'other' ? undefined : t('optionalField')} value={note} onChange={(e) => setNote(e.target.value)} className="min-h-16" />
          <Button type="submit" size="sm" variant="primary">{t('confirmThis')}</Button>
        </form>
      )}
      {mode === 'adjust' && (
        <form className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); run(() => apiPost(`/evaluations/${evalId}/overrides`, { criterionScoreId: cr.scoreId, score: Number(score), reason: note })); setMode('none'); }}>
          <Select id={`s-${cr.scoreId}`} label={t('newLevel')} value={score} onChange={(e) => setScore(e.target.value)}>
            {Array.from({ length: cr.max + 1 }, (_, n) => <option key={n} value={n}>{t('levelOf', { n, max: cr.max })}</option>)}
          </Select>
          <TextArea id={`o-${cr.scoreId}`} label={t('adjustReason')} hint={t('adjustHint')} value={note} onChange={(e) => setNote(e.target.value)} className="min-h-16" required minLength={10} />
          <Button type="submit" size="sm" variant="primary">{t('saveAdjustment')}</Button>
        </form>
      )}
    </div>
  );
}

function CompetencyReviewForm({ comp, evalId, run, pending }: { comp: ReviewDTO['competencies'][number]; evalId: string; run: Run; pending: boolean }) {
  const t = useTranslations('review');
  const [outcome, setOutcome] = useState(comp.review?.outcome ?? 'consistent_with_evidence');
  const [note, setNote] = useState(comp.review?.note ?? '');
  return (
    <form className="space-y-3 rounded-control border border-line p-3" onSubmit={(e) => { e.preventDefault(); run(() => apiPut(`/evaluations/${evalId}/competencies/${comp.id}/review`, { outcome, note: note || undefined })); }}>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-ink">{t('yourReview')}</legend>
        <div className="space-y-1.5">
          {(['consistent_with_evidence', 'adjusted', 'evidence_insufficient'] as const).map((o) => (
            <label key={o} className="flex items-start gap-2 text-sm text-ink">
              <input type="radio" name={`o-${comp.id}`} value={o} checked={outcome === o} onChange={() => setOutcome(o)} className="mt-0.5 size-4 shrink-0 accent-[var(--mp-primary)]" disabled={o === 'adjusted' && !comp.hasOverride} />
              <span>{t(`outcome.${o}`)}{o === 'adjusted' && !comp.hasOverride && <span className="block text-xs text-muted">{t('adjustFirst')}</span>}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <TextArea id={`cn-${comp.id}`} label={t('note')} optional={outcome === 'evidence_insufficient' ? undefined : t('optionalField')} value={note} onChange={(e) => setNote(e.target.value)} className="min-h-16" />
      <Button type="submit" size="sm" variant="secondary" disabled={pending || !comp.evidenceViewed}>{comp.review ? t('updateReview') : t('saveReview')}</Button>
      {!comp.evidenceViewed && <span className="ml-2 text-xs text-muted">{t('recordingView')}</span>}
    </form>
  );
}

function DecisionColumn({ data, done, reviewed, openFlags, run, pending }: { data: ReviewDTO; done: boolean; reviewed: number; openFlags: number; run: Run; pending: boolean }) {
  const t = useTranslations('review');
  const [attested, setAttested] = useState(false);
  const [summary, setSummary] = useState('');
  const ready = reviewed === data.competencies.length && openFlags === 0;
  const status = (to: string) => run(() => apiPost(`/employer/applications/${data.applicationId}/status`, { to }));
  const final = ['interview_invited', 'declined', 'withdrawn'].includes(data.status);
  return (
    <aside aria-labelledby="decide" className="min-w-0 space-y-4">
      <h2 id="decide" className="text-md font-bold">{t('decision')}</h2>
      {!done ? (
        <Card className="space-y-3">
          <p className="text-sm text-text">{t('completeBody')}</p>
          <ul className="space-y-1 text-sm">
            <li className="flex items-center gap-2">{reviewed === data.competencies.length ? <CircleCheck aria-hidden className="size-4 text-positive-ink" /> : <X aria-hidden className="size-4 text-muted" />}{t('reviewedOf', { n: reviewed, total: data.competencies.length })}</li>
            <li className="flex items-center gap-2">{openFlags === 0 ? <CircleCheck aria-hidden className="size-4 text-positive-ink" /> : <X aria-hidden className="size-4 text-muted" />}{openFlags === 0 ? t('flagsResolved') : t('flagsOpen', { n: openFlags })}</li>
          </ul>
          <TextArea id="summary" label={t('summary')} optional={t('optionalField')} value={summary} onChange={(e) => setSummary(e.target.value)} className="min-h-20" />
          <Check id="attest" label={t('attest')} checked={attested} onChange={(e) => setAttested(e.target.checked)} disabled={!ready} />
          <Button variant="primary" className="w-full" disabled={!ready || !attested || pending}
            onClick={() => run(() => apiPost(`/evaluations/${data.evaluation!.id}/complete-review`, { attested: true, summary: summary || undefined }))}>
            {t('complete')}
          </Button>
        </Card>
      ) : (
        <Notice tone="positive" icon={<CircleCheck className="size-5" />} title={t('reviewDone')}>{t('released')}</Notice>
      )}
      <div className="grid grid-cols-2 gap-3" aria-describedby={!done ? 'locked' : undefined}>
        {[
          { to: 'interview_invited', icon: <ThumbsUp aria-hidden className="size-5" />, tone: 'bg-positive-tint' },
          { to: 'info_requested', icon: <MailQuestion aria-hidden className="size-5" />, tone: 'bg-caution-tint' },
          { to: 'declined', icon: <Send aria-hidden className="size-5 rotate-180" />, tone: 'bg-paper' },
        ].map((d) => {
          const isCurrent = data.status === d.to;
          const allowed = done && !final && data.status === 'under_review';
          return (
            <button key={d.to} type="button" disabled={!allowed || pending} onClick={() => status(d.to)} aria-pressed={isCurrent}
              className={cn('flex items-center justify-center gap-2 rounded-card p-3 text-center text-sm font-bold text-ink outline-ink', d.tone,
                d.to === 'declined' ? 'col-span-2 min-h-14 flex-row' : 'min-h-28 flex-col',
                allowed && 'stamp stamp-press', !allowed && !isCurrent && 'opacity-55')}>
              {!done ? <Lock aria-hidden className="size-4" /> : d.icon}{t(`decide.${d.to}` as never)}
            </button>
          );
        })}
      </div>
      {!done && <p id="locked" className="text-xs text-muted">{t('lockedNote')}</p>}
      {data.status === 'info_requested' && <Button variant="secondary" onClick={() => status('under_review')}>{t('backToReview')}</Button>}
      <StampDoodle className="mx-auto h-40 w-auto" />
    </aside>
  );
}
