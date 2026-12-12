'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CircleCheck, CloudOff, Languages, LoaderCircle, Timer } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { apiPost, apiPut } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, Card, Chip, Notice, Panel } from '@/components/ui/primitives';

export interface PlayerDTO {
  attemptId: string; applicationId: string; status: string; remainingSeconds: number; instructions: string; resources: string;
  sections: { id: string; title: string; kind: string; stimulus: string; items: { id: string; type: string; prompt: string; policy: string; maxChars: number | null; competency: string; options: { id: string; text: string }[] | null }[] }[];
  responses: Record<string, { revision: number; selected: string[]; text: string }>;
}
type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export function AssessmentPlayer({ data }: { data: PlayerDTO }) {
  const t = useTranslations('player');
  const router = useRouter();
  const [answers, setAnswers] = useState(data.responses);
  const revisions = useRef<Record<string, number>>(Object.fromEntries(Object.entries(data.responses).map(([k, v]) => [k, v.revision])));
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const [save, setSave] = useState<SaveState>('idle');
  const [left, setLeft] = useState(data.remainingSeconds);
  const [announce, setAnnounce] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [expired, setExpired] = useState(data.status !== 'in_progress');
  const items = data.sections.flatMap((s) => s.items);
  const answered = items.filter((i) => (i.options ? (answers[i.id]?.selected.length ?? 0) > 0 : (answers[i.id]?.text.trim().length ?? 0) > 0)).length;

  const submit = useCallback(async () => {
    setSubmitting(true);
    await Promise.all(Object.values(timers.current).map((x) => clearTimeout(x)));
    await apiPost(`/attempts/${data.attemptId}/submit`, {});
    router.push(`/student/applications/${data.applicationId}`);
    router.refresh();
  }, [data.attemptId, data.applicationId, router]);

  useEffect(() => {
    if (expired) return;
    const end = Date.now() + data.remainingSeconds * 1000;
    const id = setInterval(() => {
      const s = Math.max(0, Math.round((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 300) setAnnounce(t('fiveMinutes'));
      if (s === 60) setAnnounce(t('oneMinute'));
      if (s === 0) { clearInterval(id); setExpired(true); submit(); }
    }, 1000);
    return () => clearInterval(id);
  }, [data.remainingSeconds, expired, submit, t]);

  async function persist(itemId: string, body: { selectedOptionIds?: string[]; textValue?: string }) {
    setSave('saving');
    const r = await apiPut<{ revision: number }>(`/attempts/${data.attemptId}/responses/${itemId}`, { revision: revisions.current[itemId] ?? 0, ...body });
    if (r.ok) { revisions.current[itemId] = r.data.revision; setSave('saved'); return; }
    if (r.code === 'CONFLICT') {
      // Another tab saved first: take the server revision and save again (last write wins for the student's own answer).
      const v = await fetch(`/api/v1/attempts/${data.attemptId}`).then((x) => x.json()).catch(() => null);
      const rev = v?.responses?.[itemId]?.revision;
      if (typeof rev === 'number') { revisions.current[itemId] = rev; return persist(itemId, body); }
    }
    if (r.code === 'DEADLINE_PASSED' || r.code === 'INVALID_STATE') { setExpired(true); return; }
    setSave('error');
  }
  const queue = (itemId: string, body: { selectedOptionIds?: string[]; textValue?: string }, delay: number) => {
    clearTimeout(timers.current[itemId]);
    timers.current[itemId] = setTimeout(() => persist(itemId, body), delay);
  };

  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');
  return (
    <div className="space-y-6">
      <div className="sticky top-0 z-10 -mx-4 bg-paper/95 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8">
        <div className="flex flex-wrap items-center gap-3">
          <p className={cn('flex items-center gap-2 rounded-control px-3 py-2 text-md font-extrabold tabular-nums outline-ink', left <= 300 ? 'bg-caution-tint text-ink' : 'bg-primary-tint text-ink')}
            role="timer" aria-label={t('timeLeft', { m: Math.floor(left / 60) })}>
            <Timer aria-hidden className="size-5" />{mm}:{ss}
          </p>
          <p className="text-sm text-text">{t('answered', { n: answered, total: items.length })}</p>
          <p className="flex items-center gap-1.5 text-sm text-muted" aria-live="polite">
            {save === 'saving' && <><LoaderCircle aria-hidden className="size-4 motion-safe:animate-spin" />{t('saving')}</>}
            {save === 'saved' && <><CircleCheck aria-hidden className="size-4 text-positive-ink" />{t('saved')}</>}
            {save === 'error' && <><CloudOff aria-hidden className="size-4 text-attention-ink" /><span className="text-attention-ink">{t('saveError')}</span></>}
          </p>
          <Button variant="primary" className="ml-auto" disabled={expired || submitting} onClick={() => setConfirming(true)}>{t('finish')}</Button>
        </div>
        <p className="sr-only" aria-live="assertive">{announce}</p>
      </div>

      {expired && <Notice tone="caution" title={t('expiredTitle')}>{t('expiredBody')}</Notice>}
      {confirming && !expired && (
        <Card className="space-y-3 outline-ink">
          <p className="font-bold text-ink">{t('confirmTitle')}</p>
          <p className="text-sm text-text">{answered < items.length ? t('confirmUnanswered', { n: items.length - answered }) : t('confirmAll')}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" disabled={submitting} onClick={submit}>{submitting ? t('submitting') : t('submit')}</Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>{t('keepWorking')}</Button>
          </div>
        </Card>
      )}

      <Card className="space-y-1 text-sm text-text"><p>{data.instructions}</p><p className="text-muted">{data.resources}</p></Card>

      {data.sections.map((sec, si) => (
        <Panel key={sec.id} aria-labelledby={`s-${sec.id}`}>
          <h2 id={`s-${sec.id}`} className="mb-3 text-lg font-bold">{t('section', { n: si + 1, title: sec.title })}</h2>
          {sec.stimulus && (
            <Card className="mb-4">
              <p className="mb-2 text-xs font-semibold text-muted">{t(`material.${sec.kind}` as never)}</p>
              <div className={cn(sec.kind === 'log' ? 'mono-log' : 'prose-plain text-base leading-relaxed', 'rounded-control bg-canvas p-3 text-ink')}>{sec.stimulus}</div>
            </Card>
          )}
          <ol className="space-y-4">
            {sec.items.map((it) => {
              const a = answers[it.id] ?? { revision: 0, selected: [], text: '' };
              const qn = items.indexOf(it) + 1;
              return (
                <li key={it.id}>
                  <Card>
                    <fieldset disabled={expired}>
                      <legend className="mb-1 font-semibold text-ink"><span className="mr-2 text-primary-strong">{t('q', { n: qn })}</span>{it.prompt}</legend>
                      <p className="mb-3 flex flex-wrap gap-1.5 text-xs text-muted">
                        <span>{t('shows', { competency: it.competency })}</span>
                        {it.policy === 'required:ja' && <Chip tone="caution" icon={<Languages aria-hidden className="size-3" />}>{t('answerJa')}</Chip>}
                        {it.type === 'multi_choice' && <Chip>{t('selectAll')}</Chip>}
                      </p>
                      {it.options ? (
                        <div className="grid gap-2">
                          {it.options.map((o) => {
                            const on = a.selected.includes(o.id);
                            return (
                              <label key={o.id} className={cn('flex cursor-pointer items-start gap-3 rounded-control p-3 text-base', on ? 'bg-primary-tint text-ink outline-ink' : 'bg-canvas text-ink hover:bg-primary-wash')}>
                                <input type={it.type === 'single_choice' ? 'radio' : 'checkbox'} name={`i-${it.id}`} checked={on} className="mt-1 size-4 shrink-0 accent-[var(--mp-primary)]"
                                  onChange={(e) => {
                                    const sel = it.type === 'single_choice' ? [o.id] : e.target.checked ? [...a.selected, o.id] : a.selected.filter((x) => x !== o.id);
                                    setAnswers((s) => ({ ...s, [it.id]: { ...a, selected: sel } }));
                                    queue(it.id, { selectedOptionIds: sel }, 50);
                                  }} />
                                <span>{o.text}</span>
                              </label>
                            );
                          })}
                        </div>
                      ) : (
                        <div>
                          <label htmlFor={`t-${it.id}`} className="sr-only">{t('yourAnswer')}</label>
                          <textarea id={`t-${it.id}`} value={a.text} maxLength={it.maxChars ?? 2500} lang={it.policy === 'required:ja' ? 'ja' : undefined}
                            aria-describedby={`c-${it.id}`} className="min-h-36 w-full rounded-control border border-line-strong bg-paper p-3 text-base leading-relaxed text-ink"
                            onChange={(e) => { const v = e.target.value; setAnswers((s) => ({ ...s, [it.id]: { ...a, text: v } })); queue(it.id, { textValue: v }, 800); }} />
                          <p id={`c-${it.id}`} className="mt-1 text-right text-xs text-muted">{t('chars', { n: a.text.length, max: it.maxChars ?? 2500 })}</p>
                        </div>
                      )}
                    </fieldset>
                  </Card>
                </li>
              );
            })}
          </ol>
        </Panel>
      ))}
      {!expired && <div className="flex justify-end"><Button variant="primary" onClick={() => { setConfirming(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>{t('finish')}</Button></div>}
    </div>
  );
}
