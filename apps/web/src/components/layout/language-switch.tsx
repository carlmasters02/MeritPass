'use client';
import { useState } from 'react';
import { useLocale } from 'next-intl';
import { Languages } from 'lucide-react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { LOCALE_NAMES, STUDENT_LOCALES, type AppLocale } from '@/i18n/routing';

/** Employers/admins: Japanese ⇄ English toggle, remembered on the profile. Students/public: all supported languages. */
export function LanguageSwitch({ mode, label }: { mode: 'employer' | 'student'; label: string }) {
  const locale = useLocale() as AppLocale;
  const path = usePathname();
  const router = useRouter();
  const [switching, setSwitching] = useState(false);
  if (mode === 'employer') {
    const other = locale === 'ja' ? 'en' : 'ja';
    return (
      <button type="button" lang={other} disabled={switching} aria-busy={switching}
        className="rounded-control px-2.5 py-1.5 text-sm font-semibold text-primary-strong hover:bg-primary-wash disabled:cursor-wait disabled:opacity-60"
        onClick={async () => {
          // Stays disabled until the page re-renders in the other language (can take a few seconds locally).
          setSwitching(true);
          await fetch('/api/v1/me', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uiLocale: other }) }).catch(() => null);
          router.replace(path, { locale: other });
        }}>
        {LOCALE_NAMES[other]}
      </button>
    );
  }
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{label}</span>
      <Languages aria-hidden className="pointer-events-none absolute left-2.5 size-4 text-primary-strong" />
      <select value={locale} onChange={(e) => router.replace(path, { locale: e.target.value as AppLocale })}
        className="h-9 appearance-none rounded-control bg-transparent pl-8 pr-3 text-sm font-semibold text-primary-strong hover:bg-primary-wash">
        {STUDENT_LOCALES.map((l) => <option key={l} value={l} lang={l}>{LOCALE_NAMES[l]}</option>)}
      </select>
    </label>
  );
}
