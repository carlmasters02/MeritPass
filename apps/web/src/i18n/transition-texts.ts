import 'server-only';
import { STUDENT_LOCALES } from './routing';

/** The language-switch confirmation and sign-out texts for every locale (English fallback per key).
 *  Passed to the client so the confirmation can show both the current and the target language. */
export type TransitionTexts = { switchTitle: string; switchBody: string; stay: string; switch: string; signingOut: string };

export async function transitionTexts(locales: readonly string[] = STUDENT_LOCALES): Promise<Record<string, TransitionTexts>> {
  const en = ((await import('../../messages/en.json')).default as { transition: TransitionTexts }).transition;
  const out: Record<string, TransitionTexts> = {};
  for (const l of locales) {
    const own = l === 'en' ? {} : ((await import(`../../messages/${l}.json`).catch(() => ({ default: {} }))).default as { transition?: Partial<TransitionTexts> }).transition ?? {};
    out[l] = { ...en, ...own };
  }
  return out;
}
