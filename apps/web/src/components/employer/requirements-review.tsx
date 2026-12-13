'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { CircleCheck, Flag, Info, Quote, Scale } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { apiPost, apiPut } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, Card, Chip, LinkButton, Notice, Panel, SectionTitle } from '@/components/ui/primitives';
import { FormError, TextArea } from '@/components/ui/form';
import { ProvenanceBadge, type Provenance } from '@/components/ui/signals';

type Decision = 'keep_as_requirement' | 'assess_instead' | 'make_preferred' | 'remove';
export interface RequirementsDTO {
  setId: string; opportunityId: string; status: 'draft' | 'approved' | 'superseded'; summary: string; seeded: boolean; description: string;
  duties: { id: string; text: string; quote: string }[];
  provenance: Provenance | null;
  requirements: { id: string; text: string; category: string; aiClassification: string | null; flags: string[]; flagged: boolean; rationale: string; method: string; question: string; confidence: string | null; origin: string; decision: Decision | null; note: string | null }[];
  competencies: { id: string; name: string; description: string; type: string; essential: boolean; weight: number; requiredLanguage: string | null; from: string[] }[];
}

const DECISIONS: Decision[] = ['assess_instead', 'keep_as_requirement', 'make_preferred', 'remove'];
const needsNote = (r: RequirementsDTO['requirements'][number], d: Decision | null) =>
  d === 'remove' || (d === 'keep_as_requirement' && r.flags.some((f) => f === 'language_certificate_gate' || f === 'native_level_language'));

export function RequirementsReview({ data }: { data: RequirementsDTO }) {
  const t = useTranslations('req');
  const tp = useTranslations('provenance');
  const te = useTranslations('errors');
  const router = useRouter();
  const editable = data.status === 'draft';
  const [dec, setDec] = useState<Record<string, { decision: Decision | null; note: string }>>(
    Object.fromEntries(data.requirements.map((r) => [r.id, { decision: r.decision ?? (r.flagged ? null : 'keep_as_requirement'), note: r.note ?? '' }])));
  const [comp, setComp] = useState<Record<string, { essential: boolean; weight: number }>>(
    Object.fromEntries(data.competencies.map((c) => [c.id, { essential: c.essential, weight: c.weight }])));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const flagged = data.requirements.filter((r) => r.flagged);
  const others = data.requirements.filter((r) => !r.flagged);
  const decided = flagged.filter((r) => dec[r.id]?.decision && (!needsNote(r, dec[r.id]!.decision) || dec[r.id]!.note.trim())).length;
  const ready = decided === flagged.length;

  async function approve() {
    setPending(true); setError(null);
    const save = await apiPut(`/requirement-sets/${data.setId}`, {
      requirements: data.requirements.map((r) => ({ id: r.id, decision: dec[r.id]!.decision ?? 'keep_as_requirement', note: dec[r.id]!.note.trim() || undefined })),
      competencies: data.competencies.map((c) => ({ id: c.id, isEssential: comp[c.id]!.essential, weight: comp[c.id]!.weight })),
    });
    if (!save.ok) { setPending(false); setError(te(save.code as never)); return; }
    const r = await apiPost(`/requirement-sets/${data.setId}/approve`, {});
    if (!r.ok) { setPending(false); setError(te(r.code as never)); return; }
    router.push(`/employer/opportunities/${data.opportunityId}/assessment`);
    router.refresh();
  }

  const provLabels = { ai: tp('ai'), live: tp('live'), mock: tp('mock'), recorded: tp('recorded'), template: tp('template') };
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <OriginalDescription text={data.description} requirements={data.requirements} label={t('original')} hint={t('originalHint')} />
      <div className="min-w-0 space-y-6">
        <Panel>
          <SectionTitle action={data.provenance ? <ProvenanceBadge source={data.provenance} labels={provLabels} /> : data.seeded ? <Chip>{t('seeded')}</Chip> : null}>{t('analysisTitle')}</SectionTitle>
          <Card className="space-y-4">
            <p className="max-w-[75ch] text-base text-ink">{data.summary}</p>
            {data.duties.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-ink">{t('duties')}</h3>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {data.duties.map((d) => (
                    <li key={d.id} className="rounded-control bg-canvas p-3 text-sm">
                      <p className="font-semibold text-ink">{d.text}</p>
                      <p className="mt-1 flex gap-1.5 text-xs text-muted"><Quote aria-hidden className="mt-0.5 size-3 shrink-0" />{d.quote}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        </Panel>

        <Panel aria-labelledby="flagged">
          <SectionTitle id="flagged">{t('flaggedTitle', { n: flagged.length })}</SectionTitle>
          <p className="-mt-1 mb-4 max-w-[70ch] text-sm text-text">{t('flaggedBody')}</p>
          {flagged.length === 0 && <Card><p className="text-sm text-text">{t('noneFlagged')}</p></Card>}
          <ul className="space-y-4">
            {flagged.map((r, idx) => {
              const d = dec[r.id]!;
              const fair = r.flags.includes('potential_fair_recruitment_risk');
              return (
                <li key={r.id} id={`req-${r.id}`} className="scroll-mt-6">
                  <Card className={cn('space-y-4', d.decision ? '' : 'outline-ink')}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <blockquote className="flex min-w-0 flex-1 basis-72 gap-2 text-md font-bold text-ink"><span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-caution-tint text-xs text-caution-ink">{idx + 1}</span><span>“{r.text}”</span></blockquote>
                      <div className="flex flex-wrap gap-1.5">
                        <Chip>{t(`cat.${r.category}` as never)}</Chip>
                        {r.flags.filter((f) => f !== 'needs_clarification').map((f) => <Chip key={f} tone="caution" icon={<Flag aria-hidden className="size-3" />}>{t(`flag.${f}` as never)}</Chip>)}
                      </div>
                    </div>
                    {r.origin === 'system' && <p className="text-xs text-muted">{t('systemRow')}</p>}
                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="rounded-control bg-canvas p-3">
                        <p className="mb-1 text-xs font-semibold text-muted">{t('why')}</p>
                        <p className="text-sm text-ink">{r.rationale}</p>
                      </div>
                      <div className="space-y-3 rounded-control bg-canvas p-3">
                        {r.method && <div><p className="mb-1 text-xs font-semibold text-muted">{t('method')}</p><p className="text-sm text-ink">{r.method}</p></div>}
                        {r.question && <div><p className="mb-1 text-xs font-semibold text-muted">{t('question')}</p><p className="text-sm text-ink">{r.question}</p></div>}
                      </div>
                    </div>
                    {fair && <Notice tone="attention" icon={<Scale className="size-4" />} title={t('fairTitle')}>{t('fairBody')}</Notice>}
                    {editable ? (
                      <fieldset>
                        <legend className="mb-2 text-sm font-semibold text-ink">{t('decisionLegend')}</legend>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {DECISIONS.map((o) => (
                            <label key={o} className={cn('flex cursor-pointer gap-2.5 rounded-control p-3 text-sm', d.decision === o ? 'bg-primary-tint outline-ink' : 'bg-canvas hover:bg-primary-wash')}>
                              <input type="radio" name={`d-${r.id}`} value={o} checked={d.decision === o} className="mt-0.5 size-4 shrink-0 accent-[var(--mp-primary)]"
                                onChange={() => setDec((s) => ({ ...s, [r.id]: { ...s[r.id]!, decision: o } }))} />
                              <span><span className="block font-semibold text-ink">{t(`decision.${o}.label`)}</span><span className="text-xs text-text">{t(`decision.${o}.effect`)}</span></span>
                            </label>
                          ))}
                        </div>
                        {(d.decision && needsNote(r, d.decision)) || d.note ? (
                          <div className="mt-3">
                            <TextArea id={`note-${r.id}`} label={t('note')} hint={needsNote(r, d.decision) ? t('noteRequired') : undefined} optional={needsNote(r, d.decision) ? undefined : t('optional')}
                              value={d.note} maxLength={500} className="min-h-16" onChange={(e) => setDec((s) => ({ ...s, [r.id]: { ...s[r.id]!, note: e.target.value } }))} />
                          </div>
                        ) : null}
                      </fieldset>
                    ) : (
                      <p className="flex items-center gap-2 text-sm font-semibold text-ink"><CircleCheck aria-hidden className="size-4 text-positive-ink" />{t(`decision.${r.decision ?? 'keep_as_requirement'}.label`)}{r.note ? <span className="font-normal text-text">— {r.note}</span> : null}</p>
                    )}
                  </Card>
                </li>
              );
            })}
          </ul>
        </Panel>

        {others.length > 0 && (
          <Panel aria-labelledby="others">
            <SectionTitle id="others">{t('othersTitle')}</SectionTitle>
            <ul className="divide-y divide-line rounded-card bg-paper">
              {others.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-3 p-4">
                  <p className="min-w-0 flex-1 basis-60 text-sm text-ink">{r.text}</p>
                  <Chip>{t(`cat.${r.category}` as never)}</Chip>
                  {editable ? (
                    <select aria-label={t('decisionFor', { text: r.text.slice(0, 40) })} value={dec[r.id]!.decision ?? 'keep_as_requirement'}
                      onChange={(e) => setDec((s) => ({ ...s, [r.id]: { ...s[r.id]!, decision: e.target.value as Decision } }))}
                      className="rounded-control border border-line-strong bg-paper px-2 py-1.5 text-sm text-ink">
                      {DECISIONS.map((o) => <option key={o} value={o}>{t(`decision.${o}.label`)}</option>)}
                    </select>
                  ) : <span className="text-sm font-semibold text-ink">{t(`decision.${r.decision ?? 'keep_as_requirement'}.label`)}</span>}
                </li>
              ))}
            </ul>
          </Panel>
        )}

        <Panel aria-labelledby="comps">
          <SectionTitle id="comps">{t('competencies')}</SectionTitle>
          <p className="-mt-1 mb-3 text-sm text-text">{t('competenciesBody')}</p>
          <ul className="space-y-2">
            {data.competencies.map((c) => (
              <li key={c.id} className="rounded-card bg-paper p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{c.name}</p>
                    <p className="mt-1 flex flex-wrap gap-1.5"><Chip>{t(`ctype.${c.type}` as never)}</Chip>{c.requiredLanguage && <Chip tone="primary">{t('inLanguage', { lang: c.requiredLanguage.toUpperCase() })}</Chip>}</p>
                  </div>
                  {editable ? (
                    <label className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-ink">
                      <input type="checkbox" checked={comp[c.id]!.essential} className="size-4 accent-[var(--mp-primary)]"
                        onChange={(e) => setComp((s) => ({ ...s, [c.id]: { ...s[c.id]!, essential: e.target.checked } }))} />{t('essential')}
                    </label>
                  ) : <Chip tone={c.essential ? 'primary' : 'neutral'}>{c.essential ? t('essential') : t('preferred')}</Chip>}
                </div>
                <p className="mt-1 text-sm text-text">{c.description}</p>
              </li>
            ))}
          </ul>
        </Panel>
        {editable ? (
          <Card className="space-y-3 outline-ink">
            <p className="text-sm font-semibold text-ink">{t('decidedOf', { n: decided, total: flagged.length })}</p>
            <div className="h-3 overflow-hidden rounded-[6px] bg-primary-tint outline-ink"><div className="h-full bg-primary" style={{ width: `${flagged.length ? (decided / flagged.length) * 100 : 100}%` }} /></div>
            <FormError message={error} />
            <Button variant="primary" className="w-full" disabled={!ready || pending} onClick={approve}>{pending ? t('approving') : t('approve')}</Button>
            <p className="flex gap-1.5 text-xs text-muted"><Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />{t('approveNote')}</p>
          </Card>
        ) : (
          <Card className="space-y-3 bg-positive-tint">
            <p className="flex items-center gap-2 font-semibold text-ink"><CircleCheck aria-hidden className="size-5 text-positive-ink" />{t('approved')}</p>
            <LinkButton href={`/employer/opportunities/${data.opportunityId}/assessment`} variant="primary" className="w-full">{t('toAssessment')}</LinkButton>
          </Card>
        )}
      </div>
    </div>
  );
}

/** Left column (design brief): the employer's own text, unchanged, with each requirement highlighted. Flagged
 * barriers are numbered and link to their decision card on the right. */
function OriginalDescription({ text, requirements, label, hint }: { text: string; requirements: RequirementsDTO['requirements']; label: string; hint: string }) {
  const flaggedIds = requirements.filter((r) => r.flagged).map((r) => r.id);
  const marks = requirements
    .map((r) => ({ r, at: text.indexOf(r.text) }))
    .filter((m) => m.at >= 0)
    .sort((a, b) => a.at - b.at)
    .filter((m, i, arr) => i === 0 || m.at >= arr[i - 1]!.at + arr[i - 1]!.r.text.length);
  const parts: React.ReactNode[] = [];
  let pos = 0;
  for (const { r, at } of marks) {
    if (at > pos) parts.push(<span key={`t${pos}`}>{text.slice(pos, at)}</span>);
    const n = flaggedIds.indexOf(r.id);
    parts.push(r.flagged ? (
      <a key={r.id} href={`#req-${r.id}`} className="rounded-[4px] bg-caution-tint px-0.5 text-ink underline decoration-caution-ink decoration-2 underline-offset-4 hover:bg-attention-wash">
        <sup className="mr-0.5 font-bold not-italic text-caution-ink">{n + 1}</sup>{r.text}
      </a>
    ) : <mark key={r.id} className="rounded-[4px] bg-primary-wash px-0.5 text-ink">{r.text}</mark>);
    pos = at + r.text.length;
  }
  if (pos < text.length) parts.push(<span key={`t${pos}`}>{text.slice(pos)}</span>);
  return (
    <Panel aria-labelledby="orig" className="min-w-0 xl:sticky xl:top-6 xl:max-h-[calc(100dvh-3rem)] xl:self-start xl:overflow-auto">
      <SectionTitle id="orig">{label}</SectionTitle>
      <Card><p className="prose-plain text-base leading-[1.75] text-ink">{parts}</p></Card>
      <p className="mt-3 text-xs text-muted">{hint}</p>
    </Panel>
  );
}
