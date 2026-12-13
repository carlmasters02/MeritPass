'use client';
import { useEffect, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import { Languages } from 'lucide-react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { LOCALE_NAMES, STUDENT_LOCALES, isEmployerLocale, type AppLocale } from '@/i18n/routing';
import type { TransitionTexts } from '@/i18n/transition-texts';
import { Button } from '@/components/ui/primitives';

/**
 * Employers/admins: Japanese ⇄ English toggle, remembered on the profile. Students/public: all supported languages.
 * Switching re-renders the page and drops anything typed but not yet saved, so when the page has unsaved typing
 * we first ask for confirmation in BOTH the current and the target language (each block marked with its lang).
 */
export function LanguageSwitch({ mode, label, texts, groups }: { mode: 'employer' | 'student'; label: string; texts: Record<string, TransitionTexts>;
  /** Public pages: label which languages also cover employer screens (EN/JA) and which are student-only. */
  groups?: { both: string; students: string } }) {
  const locale = useLocale() as AppLocale;
  const path = usePathname();
  const router = useRouter();
  const [switching, setSwitching] = useState(false);
  const [target, setTarget] = useState<AppLocale | null>(null);
  const dirty = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const stayButton = useRef<HTMLButtonElement>(null);

  // Typing inside the page's forms marks it as having unsaved work; moving to another page clears the mark.
  useEffect(() => {
    const onInput = (e: Event) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest('main') && el.matches('input:not([type=search]):not([type=hidden]), textarea, select')) dirty.current = true;
    };
    document.addEventListener('input', onInput, true);
    return () => document.removeEventListener('input', onInput, true);
  }, []);
  useEffect(() => { dirty.current = false; }, [path]);
  // Open the confirmation with focus on the safe choice ("Keep editing"), so Enter never discards work by accident.
  useEffect(() => { if (target) { dialog.current?.showModal(); stayButton.current?.focus(); } }, [target]);

  async function go(to: AppLocale) {
    setSwitching(true);
    if (mode === 'employer') {
      await fetch('/api/v1/me', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uiLocale: to }) }).catch(() => null);
    }
    router.replace(path, { locale: to });
  }
  const request = (to: AppLocale) => { if (to === locale) return; if (dirty.current) setTarget(to); else void go(to); };
  const close = () => { dialog.current?.close(); setTarget(null); };

  const cur = texts[locale] ?? texts.en!;
  const tgt = target ? texts[target] ?? texts.en! : null;
  const fill = (s: string) => s.replace('{language}', target ? LOCALE_NAMES[target] : '');
  const confirm = target && tgt && (
    <dialog ref={dialog} aria-labelledby="lang-confirm-title" onClose={() => setTarget(null)}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-panel border border-line bg-paper p-0 text-text shadow-raised backdrop:bg-ink/40 backdrop:backdrop-blur-[2px]">
      <div className="space-y-4 p-6">
        <div lang={locale} className="space-y-1.5">
          <h2 id="lang-confirm-title" className="text-lg font-bold">{fill(cur.switchTitle)}</h2>
          <p className="text-sm">{cur.switchBody}</p>
        </div>
        {target !== locale && (
          <div lang={target} className="space-y-1.5 border-t border-line pt-4">
            <p className="text-lg font-bold text-ink">{fill(tgt.switchTitle)}</p>
            <p className="text-sm">{tgt.switchBody}</p>
          </div>
        )}
        {/* Stacked, full-width, wrapping buttons: two languages per label can be long (e.g. Burmese, Sinhala). */}
        <div className="grid gap-2 pt-2">
          <Button variant="primary" className="h-auto min-h-10 flex-wrap whitespace-normal py-2.5 text-center" onClick={() => { const to = target; close(); void go(to); }}>
            <span lang={locale}>{cur.switch}</span><span aria-hidden>·</span><span lang={target}>{tgt.switch}</span>
          </Button>
          <Button ref={stayButton} variant="secondary" className="h-auto min-h-10 flex-wrap whitespace-normal py-2.5 text-center" onClick={close}>
            <span lang={locale}>{cur.stay}</span><span aria-hidden>·</span><span lang={target}>{tgt.stay}</span>
          </Button>
        </div>
      </div>
    </dialog>
  );

  if (mode === 'employer') {
    const other = locale === 'ja' ? 'en' : 'ja';
    return (
      <>
        <button type="button" lang={other} disabled={switching} aria-busy={switching}
          className="rounded-control px-2.5 py-1.5 text-sm font-semibold text-primary-strong hover:bg-primary-wash disabled:cursor-wait disabled:opacity-60"
          onClick={() => request(other)}>
          {LOCALE_NAMES[other]}
        </button>
        {confirm}
      </>
    );
  }
  return (
    <>
      <label className="relative inline-flex items-center">
        <span className="sr-only">{label}</span>
        <Languages aria-hidden className="pointer-events-none absolute left-2.5 size-4 text-primary-strong" />
        <select value={locale} onChange={(e) => request(e.target.value as AppLocale)} disabled={switching}
          className="h-9 appearance-none rounded-control bg-transparent pl-8 pr-3 text-sm font-semibold text-primary-strong hover:bg-primary-wash">
          {groups ? (
            <>
              <optgroup label={groups.both}>{STUDENT_LOCALES.filter((l) => isEmployerLocale(l)).map((l) => <option key={l} value={l} lang={l}>{LOCALE_NAMES[l]}</option>)}</optgroup>
              <optgroup label={groups.students}>{STUDENT_LOCALES.filter((l) => !isEmployerLocale(l)).map((l) => <option key={l} value={l} lang={l}>{LOCALE_NAMES[l]}</option>)}</optgroup>
            </>
          ) : STUDENT_LOCALES.map((l) => <option key={l} value={l} lang={l}>{LOCALE_NAMES[l]}</option>)}
        </select>
      </label>
      {confirm}
    </>
  );
}
