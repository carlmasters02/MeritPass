'use client';
import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CircleCheck, CircleX, Info, LoaderCircle, Sparkles } from 'lucide-react';
import { deterministicRepresentations, fitProfile, kanaConvert, PRESETS, splitParts, validateLegalName } from '@meritpass/identity-kit';
import { useRouter } from '@/i18n/navigation';
import { apiPost, apiPut } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, Card, Chip, Notice, Panel, SectionTitle } from '@/components/ui/primitives';
import { Field, FormError } from '@/components/ui/form';
import { ProvenanceBadge } from '@/components/ui/signals';

type Rep = { kind: string; value: string; source: string; status: string; note: { en?: string; ja?: string } | null };

export function IdentityForm({ initial, next }: { initial: { legalName: string; preferredName: string; representations: Rep[] }; next: string | null }) {
  const t = useTranslations('student');
  const tx = t as unknown as (k: string, v?: Record<string, string | number>) => string; // dynamic keys
  const tp = useTranslations('provenance');
  const te = useTranslations('errors');
  const locale = useLocale();
  const router = useRouter();
  const [legal, setLegal] = useState(initial.legalName);
  const [preferred, setPreferred] = useState(initial.preferredName);
  const savedKana = initial.representations.find((r) => r.kind === 'katakana' && r.status === 'approved');
  const [kana, setKana] = useState(savedKana?.value ?? '');
  const [kanaSource, setKanaSource] = useState<'user_entered' | 'ai_suggested'>(savedKana?.source === 'ai_suggested' ? 'ai_suggested' : 'user_entered');
  const [approved, setApproved] = useState<Record<string, boolean>>(
    Object.fromEntries(initial.representations.filter((r) => r.status === 'approved' && r.kind !== 'katakana').map((r) => [r.kind, true])));
  const [suggestions, setSuggestions] = useState<Rep[]>(initial.representations.filter((r) => r.source === 'ai_suggested' && r.status === 'suggested'));
  const [suggesting, setSuggesting] = useState(false);
  const [suggestSource, setSuggestSource] = useState<{ kind: 'live'; model?: string | null } | { kind: 'mock' } | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedOk, setSavedOk] = useState(false);

  const v = useMemo(() => validateLegalName(legal), [legal]);
  const reps = useMemo(() => (v.ok ? deterministicRepresentations(v.value) : []), [v]);
  const kanaResult = useMemo(() => (kana.trim() ? kanaConvert(kana.trim(), 'katakana') : null), [kana]);
  const kanaOk = !!kanaResult?.ok && /^[゠-ヿ　・ー\s]+$/.test(kanaResult.value);
  const approvedReps = [
    ...reps.filter((r) => approved[r.kind]).map((r) => ({ kind: r.kind, value: r.result.value, status: 'approved' as const })),
    ...(kanaOk ? [{ kind: 'katakana', value: kanaResult!.value.replace(/\s+/g, '　'), status: 'approved' as const }] : []),
  ];
  const compat = v.ok ? Object.values(PRESETS).map((p) => fitProfile({ legalName: v.value, representations: approvedReps }, p)) : [];
  const mononym = v.ok && splitParts(v.value).isMononym;
  const pick = (x: { en?: string; ja?: string } | null) => (x ? (locale === 'ja' ? x.ja ?? x.en : x.en ?? x.ja) ?? '' : '');

  async function save() {
    setPending(true); setError(null); setSavedOk(false);
    const r = await apiPut('/me/identity', {
      legalName: legal, preferredName: preferred.trim() || undefined, isMononym: mononym,
      representations: [
        ...reps.map((r) => ({ kind: r.kind, value: r.result.value, source: 'deterministic', approved: !!approved[r.kind] })),
        ...(kanaOk ? [{ kind: 'katakana', value: kanaResult!.value.replace(/\s+/g, '　'), source: kanaSource, approved: true }] : []),
      ],
    });
    setPending(false);
    if (!r.ok) { setError(te(r.code as never)); return; }
    setSavedOk(true);
    if (next) router.push(next); else router.refresh();
  }

  async function suggest() {
    setSuggesting(true); setError(null);
    const r = await apiPost<{ operationId: string }>('/identity/katakana-suggestions', {});
    if (!r.ok) { setSuggesting(false); setError(te(r.code as never)); return; }
    for (let i = 0; i < 40; i++) {
      await new Promise((res) => setTimeout(res, 1500));
      const op = await fetch(`/api/v1/ai-operations/${r.data.operationId}`).then((x) => x.json()).catch(() => null);
      if (op?.status === 'succeeded' || op?.status === 'failed') {
        setSuggestSource(op.isMock ? { kind: 'mock' } : { kind: 'live', model: op.model });
        const id = await fetch('/api/v1/me/identity').then((x) => x.json()).catch(() => null);
        const s = (id?.representations ?? []).filter((x: { source: string; status: string }) => x.source === 'ai_suggested' && x.status === 'suggested')
          .map((x: { kind: string; value: string; source: string; status: string; warnings: { en?: string; ja?: string }[] }) => ({ ...x, note: x.warnings?.[0] ?? null }));
        setSuggestions(s);
        if (op.status === 'failed' || !s.length) setError(t('id.suggestFailed'));
        break;
      }
    }
    setSuggesting(false);
  }

  const errText = (code: string, position?: number, ch?: string) => tx(`id.err.${code}`, { position: position ?? 0, char: ch ?? '' });
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-6">
        <Panel aria-labelledby="legal">
          <SectionTitle id="legal">{t('id.legalTitle')}</SectionTitle>
          <Card className="space-y-4">
            <Field id="legalName" label={t('id.legalLabel')} hint={t('id.legalHint')} value={legal} onChange={(e) => setLegal(e.target.value)} autoComplete="name"
              error={legal && !v.ok ? v.errors.map((e) => errText(e.code, e.position, e.char)).join(' ') : undefined} className="text-md font-semibold" />
            {v.ok && v.warnings.length > 0 && <Notice tone="caution" icon={<Info className="size-4" />}>{v.warnings.map((w) => t(`id.warn.${w}` as never)).join(' ')}</Notice>}
            {mononym && <p className="text-sm text-text">{t('id.mononym')}</p>}
            <Field id="preferred" label={t('id.preferred')} hint={t('id.preferredHint')} optional={t('optional')} value={preferred} onChange={(e) => setPreferred(e.target.value)} maxLength={120} />
          </Card>
        </Panel>

        {reps.length > 0 && (
          <Panel aria-labelledby="forms">
            <SectionTitle id="forms">{t('id.formsTitle')}</SectionTitle>
            <p className="-mt-1 mb-3 text-sm text-text">{t('id.formsBody')}</p>
            <ul className="space-y-2">
              {reps.map((r) => {
                const changed = r.result.transformations.filter((x) => x.code.startsWith('diacritic_removed') || x.code.startsWith('letter_substituted')).length;
                const needsInput = 'requiresUserInput' in r.result && (r.result as { requiresUserInput: boolean }).requiresUserInput;
                return (
                  <li key={r.kind}>
                    <label className={cn('flex cursor-pointer items-start gap-3 rounded-card p-4', approved[r.kind] ? 'bg-primary-tint outline-ink' : 'bg-paper hover:bg-primary-wash')}>
                      <input type="checkbox" className="mt-1 size-5 shrink-0 accent-[var(--mp-primary)]" checked={!!approved[r.kind]} disabled={needsInput}
                        onChange={(e) => setApproved((s) => ({ ...s, [r.kind]: e.target.checked }))} />
                      <span className="min-w-0">
                        <span className="block text-xs text-text">{t(`id.kind.${r.kind}` as never)}</span>
                        <span className="block break-all text-md font-bold text-ink">{r.result.value}</span>
                        <span className="text-xs text-text">{needsInput ? t('id.needsInput') : tx(`id.explain.${r.kind}`, { n: changed })}</span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </Panel>
        )}

        <Panel aria-labelledby="kana">
          <SectionTitle id="kana">{t('id.kanaTitle')}</SectionTitle>
          <Card className="space-y-4">
            <Field id="katakana" label={t('id.kanaLabel')} hint={t('id.kanaHint')} optional={t('optional')} value={kana} lang="ja"
              onChange={(e) => { setKana(e.target.value); setKanaSource('user_entered'); }}
              error={kana.trim() && !kanaOk ? t('id.kanaInvalid') : undefined} />
            {kanaOk && kanaResult!.value !== kana.trim() && <p className="text-sm text-text">{t('id.kanaConverted', { value: kanaResult!.value })}</p>}
            <div className="space-y-2 rounded-control bg-canvas p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-ink">{t('id.suggestTitle')}</p>
                <Button size="sm" variant="secondary" disabled={!initial.legalName || suggesting} onClick={suggest}>
                  {suggesting ? <LoaderCircle aria-hidden className="size-4 motion-safe:animate-spin" /> : <Sparkles aria-hidden className="size-4" />}{t('id.suggest')}
                </Button>
              </div>
              <p className="text-xs text-muted">{initial.legalName ? t('id.suggestNote') : t('id.suggestSaveFirst')}</p>
              {suggestions.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {suggestions.map((s) => (
                    <li key={s.value}>
                      <button type="button" onClick={() => { setKana(s.value); setKanaSource('ai_suggested'); }} lang="ja" title={pick(s.note)}
                        className={cn('rounded-control px-3 py-2 text-md font-bold text-ink', kana === s.value ? 'bg-primary-tint outline-ink' : 'bg-paper hover:bg-primary-wash')}>{s.value}</button>
                    </li>
                  ))}
                </ul>
              )}
              {suggestions.length > 0 && (suggestSource
                ? <ProvenanceBadge source={suggestSource} labels={{ ai: tp('ai'), live: tp('live'), mock: tp('mock'), recorded: tp('recorded'), template: tp('template') }} />
                : <p className="text-xs text-muted">{t('id.aiSuggested')}</p>)}
            </div>
          </Card>
        </Panel>
        <FormError message={error} />
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" disabled={!v.ok || pending} onClick={save}>{next ? t('id.saveContinue') : t('id.save')}</Button>
          {savedOk && <span role="status" className="text-sm font-semibold text-positive-ink">{t('saved')}</span>}
        </div>
      </div>

      <aside className="min-w-0 space-y-4 xl:sticky xl:top-6 xl:self-start">
        <Panel aria-labelledby="compat">
          <SectionTitle id="compat">{t('id.compatTitle')}</SectionTitle>
          <p className="-mt-1 mb-3 text-sm text-text">{t('id.compatBody')}</p>
          {!v.ok ? <p className="text-sm text-muted">{t('id.compatEmpty')}</p> : (
            <ul className="space-y-2">
              {compat.map((c) => (
                <li key={c.profile} className="rounded-card bg-paper p-3">
                  <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                    {c.fits.length ? <CircleCheck aria-hidden className="size-4 text-positive-ink" /> : <CircleX aria-hidden className="size-4 text-attention-ink" />}
                    {t(`id.preset.${c.profile}` as never)}
                  </p>
                  {c.fits.length > 0
                    ? <p className="mt-1 text-xs text-text">{t('id.fitsWith', { kind: t(`id.kind.${c.fits[0]!.kind}` as never), value: c.fits[0]!.value })}</p>
                    : <p className="mt-1 text-xs text-text">{t('id.doesNotFit')}</p>}
                  {c.notes.map((n) => <p key={n} className="mt-1 text-xs text-muted">{t(`id.note.${n}` as never)}</p>)}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-muted">{t('id.compatDisclaimer')}</p>
        </Panel>
        <Card>
          <p className="mb-1 text-xs text-muted">{t('id.employerSees')}</p>
          <p className="break-all text-md font-bold text-ink">{v.ok ? v.value : '—'}</p>
          {approvedReps.length > 0 && <p className="mt-1 flex flex-wrap gap-1.5">{approvedReps.map((r) => <Chip key={r.kind}>{r.value}</Chip>)}</p>}
        </Card>
      </aside>
    </div>
  );
}
