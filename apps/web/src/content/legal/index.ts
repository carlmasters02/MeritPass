import type { DocSlug, LegalSet } from './types';
import { en } from './en';
import { ja } from './ja';

export { DOC_SLUGS, LEGAL_UPDATED, LEGAL_VERSION } from './meta';
export type { Block, DocSlug, LegalDoc, LegalSet, Section } from './types';

/** Documents exist in English and Japanese; every other locale reads the English text (with a note). */
export function legalSet(locale: string): { set: LegalSet; lang: 'en' | 'ja'; fallback: boolean } {
  if (locale === 'ja') return { set: ja, lang: 'ja', fallback: false };
  return { set: en, lang: 'en', fallback: locale !== 'en' };
}

export const isDocSlug = (s: string): s is DocSlug => s === 'terms' || s === 'privacy' || s === 'accessibility' || s === 'ai';
export const LEGAL_SETS = { en, ja } as const;
