'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowRight, Bot, Check, CircleCheck, Clock, IdCard, Lock, ShieldCheck, Timer } from 'lucide-react';
import { Link, useRouter } from '@/i18n/navigation';
import { LEGAL_VERSION } from '@/content/legal/meta';
import { apiPost } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, Card, LinkButton, Notice, Panel } from '@/components/ui/primitives';
import { Check as CheckBox, FormError, TextArea } from '@/components/ui/form';
import { StampDoodle } from '@/components/ui/illustrations';

export interface HubDTO {
  id: string; status: string; motivation: string; consents: string[]; submittedAt: string | null;
  identity: { legalName: string; preferredName: string | null } | null;
  attempt: { id: string; status: string } | null;
  assessment: { minutes: number; accommodationPct: number; instructions: string; resources: string; language: string; aiToolsPolicy: 'allowed' | 'not_allowed' } | null;
  released: boolean;
}
const CONSENTS = ['terms', 'privacy', 'share_with_employer', 'ai_assisted_evaluation'] as const;
// The document each consent refers to, opened in a new tab so the application in progress is kept.
const CONSENT_DOCS = { terms: ['terms', 'readTerms'], privacy: ['privacy', 'readPrivacy'], ai_assisted_evaluation: ['ai', 'readAi'] } as const;

function Step({ n, title, done, locked, children }: { n: number; title: string; done: boolean; locked?: boolean; children: React.ReactNode }) {
  return (
    <li className={cn('rounded-card bg-paper p-5', !done && !locked && 'outline-ink')}>
      <div className="mb-3 flex items-center gap-3">
        <span aria-hidden className={cn('grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold', done ? 'bg-positive-tint text-positive-ink' : locked ? 'bg-canvas text-muted' : 'bg-primary-tint text-ink')}>
          {done ? <Check className="size-4" /> : locked ? <Lock className="size-3.5" /> : n}
        </span>
        <h2 className="text-md font-bold">{title}</h2>
      </div>
      <div>{children}</div>
    </li>
  );
}

export function ApplicationHub({ data }: { data: HubDTO }) {
  const t = useTranslations('student');
  const te = useTranslations('errors');
  const tl = useTranslations('legal');
  const ti = useTranslations('integrity');
  const [pledged, setPledged] = useState(false);
  const router = useRouter();
  const [motivation, setMotivation] = useState(data.motivation);
  const [saved, setSaved] = useState(false);
  const [agree, setAgree] = useState<Record<string, boolean>>(Object.fromEntries(CONSENTS.map((c) => [c, data.consents.includes(c)])));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const draft = data.status === 'draft';
  const attemptDone = !!data.attempt && data.attempt.status !== 'in_progress';
  const allAgreed = CONSENTS.every((c) => agree[c]);

  if (!draft) {
    return (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel>
          <Card className="space-y-4">
            <p className="flex items-center gap-2 text-md font-bold text-ink"><CircleCheck aria-hidden className="size-5 text-positive-ink" />{t('hub.submittedTitle')}</p>
            {data.submittedAt && <p className="text-sm text-text">{t('hub.submittedAt', { date: data.submittedAt })}</p>}
            <ol className="space-y-3">
              {(['scored', 'human', 'results'] as const).map((k, i) => {
                const done = k === 'scored' || data.released;
                return (
                  <li key={k} className="flex gap-3">
                    <span aria-hidden className={cn('grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold', done ? 'bg-positive-tint text-positive-ink' : 'bg-canvas text-muted')}>{done ? <Check className="size-3.5" /> : i + 1}</span>
                    <span><span className="block font-semibold text-ink">{t(`hub.next.${k}.title`)}</span><span className="text-sm text-text">{t(`hub.next.${k}.body`)}</span></span>
                  </li>
                );
              })}
            </ol>
            {data.released
              ? <LinkButton href={`/student/applications/${data.id}/results`} variant="primary">{t('hub.seeResults')}<ArrowRight aria-hidden className="size-4" /></LinkButton>
              : <Notice tone="neutral" icon={<Clock className="size-4" />}>{t('hub.waiting')}</Notice>}
          </Card>
        </Panel>
        <StampDoodle className="mx-auto hidden h-48 w-auto lg:block" />
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <Panel>
        <ol className="space-y-3">
          <Step n={1} title={t('hub.step.name')} done={!!data.identity}>
            {data.identity ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-ink"><span className="block text-xs text-muted">{t('hub.legalName')}</span><span className="font-bold">{data.identity.legalName}</span></p>
                <LinkButton href={`/student/identity?next=/student/applications/${data.id}`} variant="quiet" size="sm">{t('hub.editName')}</LinkButton>
              </div>
            ) : (
              <div className="space-y-3"><p className="text-sm text-text">{t('hub.nameBody')}</p>
                <LinkButton href={`/student/identity?next=/student/applications/${data.id}`} variant="primary"><IdCard aria-hidden className="size-4" />{t('hub.addName')}</LinkButton></div>
            )}
          </Step>
          <Step n={2} title={t('hub.step.about')} done={!!data.motivation}>
            <form className="space-y-3" onSubmit={async (e) => {
              e.preventDefault(); setSaved(false);
              const r = await fetch(`/api/v1/applications/${data.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ motivation }) });
              if (r.ok) { setSaved(true); router.refresh(); } else setError(te('INTERNAL'));
            }}>
              <TextArea id="motivation" label={t('hub.motivation')} hint={t('hub.motivationHint')} optional={t('optional')} maxLength={1000} value={motivation} onChange={(e) => setMotivation(e.target.value)} className="min-h-24" />
              <div className="flex items-center gap-3"><Button type="submit" variant="secondary" size="sm">{t('save')}</Button>{saved && <span role="status" className="text-sm text-positive-ink">{t('saved')}</span>}</div>
            </form>
          </Step>
          <Step n={3} title={t('hub.step.assessment')} done={attemptDone} locked={!data.identity}>
            {data.assessment && (
              <div className="space-y-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-ink"><Timer aria-hidden className="size-4" />{t('hub.minutes', { n: data.assessment.minutes })}{data.assessment.accommodationPct > 0 && ` ${t('hub.extra', { pct: data.assessment.accommodationPct })}`}</p>
                <p className="max-w-[65ch] text-sm text-text">{data.assessment.instructions}</p>
                <ul className="space-y-1 text-sm text-text"><li>{data.assessment.resources}</li><li>{data.assessment.language}</li></ul>
                {/* D-20261214-2: the employer's AI rule and the candidate's pledge. Nothing on screen is tracked. */}
                <p className="flex items-start gap-2 text-sm font-semibold text-ink"><Bot aria-hidden className="mt-0.5 size-4 shrink-0" />{ti(data.assessment.aiToolsPolicy === 'allowed' ? 'aiAllowed' : 'aiNotAllowed')}</p>
                {!data.attempt && (
                  <CheckBox id="pledge" checked={pledged} disabled={!data.identity || pending} onChange={(e) => setPledged(e.target.checked)}
                    label={ti(data.assessment.aiToolsPolicy === 'allowed' ? 'pledgeAllowed' : 'pledgeNotAllowed')} hint={ti('pledgeHint')} />
                )}
                {attemptDone ? <p className="flex items-center gap-2 text-sm font-semibold text-positive-ink"><CircleCheck aria-hidden className="size-4" />{t('hub.assessmentDone')}</p>
                  : data.attempt ? <LinkButton href={`/student/attempts/${data.attempt.id}`} variant="primary">{t('hub.continueAssessment')}<ArrowRight aria-hidden className="size-4" /></LinkButton>
                  : (
                    <Button variant="primary" disabled={!data.identity || !pledged || pending} onClick={async () => {
                      setPending(true); setError(null);
                      const r = await apiPost<{ attemptId: string }>(`/applications/${data.id}/attempts`, { pledge: true });
                      if (!r.ok) { setPending(false); setError(te(r.code as never)); return; }
                      router.push(`/student/attempts/${r.data.attemptId}`);
                    }}>{t('hub.start')}<ArrowRight aria-hidden className="size-4" /></Button>
                  )}
                {!data.attempt && <p className="text-xs text-muted">{t('hub.startNote')}</p>}
              </div>
            )}
          </Step>
          <Step n={4} title={t('hub.step.submit')} done={false} locked={!attemptDone}>
            <fieldset className="space-y-3">
              <legend className="mb-2 text-sm text-text">{t('hub.consentIntro')}</legend>
              {CONSENTS.map((c) => (
                <CheckBox key={c} id={`c-${c}`} label={t(`consent.${c}.label`)} checked={!!agree[c]} disabled={!attemptDone}
                  hint={<>
                    {c === 'privacy' ? tl('consent.privacyHint') : t(`consent.${c}.hint`)}
                    {c !== 'share_with_employer' && (
                      <> <Link href={`/legal/${CONSENT_DOCS[c][0]}`} target="_blank" className="font-semibold text-primary-strong underline underline-offset-2">
                        {tl(`consent.${CONSENT_DOCS[c][1]}`)}<span className="sr-only"> {tl('newTab')}</span>
                      </Link></>
                    )}
                  </>}
                  onChange={(e) => setAgree((s) => ({ ...s, [c]: e.target.checked }))} />
              ))}
            </fieldset>
            <FormError message={error} />
            <Button variant="primary" className="mt-4" disabled={!attemptDone || !allAgreed || pending} onClick={async () => {
              setPending(true); setError(null);
              const c = await apiPost(`/applications/${data.id}/consents`, { kinds: CONSENTS, policyVersion: LEGAL_VERSION });
              if (!c.ok) { setPending(false); setError(te(c.code as never)); return; }
              const r = await apiPost(`/applications/${data.id}/submit`, {});
              setPending(false);
              if (!r.ok) { setError(te(r.code as never)); return; }
              router.refresh();
            }}>{t('hub.submit')}</Button>
          </Step>
        </ol>
      </Panel>
      <aside className="min-w-0 space-y-4">
        <Card className="space-y-2">
          <p className="flex items-center gap-2 font-semibold text-ink"><ShieldCheck aria-hidden className="size-4" />{t('hub.fairTitle')}</p>
          <ul className="space-y-1.5 text-sm text-text">{(['noCamera', 'humans', 'language', 'review'] as const).map((k) => <li key={k} className="flex gap-2"><Check aria-hidden className="mt-0.5 size-4 shrink-0 text-positive-ink" />{t(`hub.fair.${k}`)}</li>)}</ul>
        </Card>
      </aside>
    </div>
  );
}
