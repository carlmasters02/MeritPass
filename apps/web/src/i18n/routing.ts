import { defineRouting } from 'next-intl/routing';

// Student-facing languages (international students in Japan); English first, Japanese second. Employer and admin
// screens are EN/JA only (Japanese default) — see EMPLOYER_LOCALES. Untranslated strings fall back to English.
export const STUDENT_LOCALES = ['en', 'ja', 'zh', 'ko', 'vi', 'ne', 'id', 'my', 'th', 'mn', 'si', 'bn', 'es', 'pt', 'fr'] as const;
export const EMPLOYER_LOCALES = ['ja', 'en'] as const;
export const LOCALE_NAMES: Record<(typeof STUDENT_LOCALES)[number], string> = {
  en: 'English', ja: '日本語', zh: '简体中文', ko: '한국어', vi: 'Tiếng Việt', ne: 'नेपाली', id: 'Bahasa Indonesia', my: 'မြန်မာ',
  th: 'ไทย', mn: 'Монгол', si: 'සිංහල', bn: 'বাংলা', es: 'Español', pt: 'Português', fr: 'Français',
};

export const routing = defineRouting({ locales: STUDENT_LOCALES, defaultLocale: 'en', localePrefix: 'always' });
export type AppLocale = (typeof routing.locales)[number];
export const isEmployerLocale = (l: string): l is (typeof EMPLOYER_LOCALES)[number] => l === 'en' || l === 'ja';
