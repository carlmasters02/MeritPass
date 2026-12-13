import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DOC_SLUGS, LEGAL_SETS, LEGAL_UPDATED, LEGAL_VERSION, type Block, type LegalSet } from '@/content/legal';
import { legalMarkdownFiles } from '@/content/legal/markdown';
import { POLICY_VERSION } from '@/server/services/applications';

const ROOT = join(import.meta.dirname, '../../../..');
const messages = (l: string) => JSON.parse(readFileSync(join(ROOT, `apps/web/messages/${l}.json`), 'utf8'));

function strings(set: LegalSet): string[] {
  const fromBlock = (b: Block): string[] => typeof b === 'string' ? [b] : 'list' in b ? b.list : [...b.table.head, ...b.table.rows.flat()];
  return [set.status.title, set.status.body, set.translationNote ?? '',
    ...Object.values(set.docs).flatMap((d) => [d.title, d.summary, ...d.sections.flatMap((s) => [s.title, ...s.blocks.flatMap(fromBlock)])])];
}
const links = (s: string) => [...s.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]!);
const shape = (b: Block) => typeof b === 'string' ? 'p' : 'list' in b ? `list:${b.list.length}` : `table:${b.table.head.length}x${b.table.rows.length}`;

describe('legal documents', () => {
  it('English and Japanese have the same documents, sections, block shapes and links', () => {
    for (const slug of DOC_SLUGS) {
      const [en, ja] = [LEGAL_SETS.en.docs[slug], LEGAL_SETS.ja.docs[slug]];
      expect(ja.sections.map((s) => s.id)).toEqual(en.sections.map((s) => s.id));
      en.sections.forEach((s, i) => expect(ja.sections[i]!.blocks.map(shape), `${slug}#${s.id}`).toEqual(s.blocks.map(shape)));
    }
    expect(strings(LEGAL_SETS.ja).flatMap(links)).toEqual(strings(LEGAL_SETS.en).flatMap(links));
  });

  it('internal links point at documents that exist, and external links use https', () => {
    for (const href of strings(LEGAL_SETS.en).flatMap(links)) {
      if (href.startsWith('/')) expect(DOC_SLUGS.map((s) => `/legal/${s}`)).toContain(href);
      else expect(href).toMatch(/^https:\/\//);
    }
  });

  it('follows the claims rule (spec §27.1) and never overclaims accessibility', () => {
    const banned = [/exempt/i, /not regulated|unregulated/i, /\bcompliant\b|complies with|in compliance with/i, /fully accessible/i,
      /\b(conforms|conformant)\b/i, /適用除外|規制の対象外|規制対象外|許可不要|届出不要|完全に準拠|適合しています/];
    const all = [...strings(LEGAL_SETS.en), ...strings(LEGAL_SETS.ja), JSON.stringify(messages('en').legal), JSON.stringify(messages('ja').legal)];
    for (const s of all) for (const re of banned) expect(s, `"${s.slice(0, 80)}…" matches ${re}`).not.toMatch(re);
    // The approved positioning sentence (§27.1) is stated in the Terms of Use in both languages.
    expect(strings(LEGAL_SETS.en).join(' ')).toContain('meritPass is designed so that employers make all hiring decisions. Its regulatory classification in Japan is under review.');
    expect(strings(LEGAL_SETS.ja).join(' ')).toContain('日本における規制上の位置づけは現在確認中です');
  });

  it('every document is marked as a draft, and the Japanese text as an unreviewed translation', () => {
    expect(LEGAL_SETS.en.status.body).toMatch(/draft/i);
    expect(LEGAL_SETS.ja.translationNote).toMatch(/レビュー/);
  });

  it('consents record the same version the documents show', () => {
    expect(POLICY_VERSION).toBe(LEGAL_VERSION);
  });

  it('docs/legal/*.md match the app content (run `pnpm legal:export` after editing)', () => {
    const files = legalMarkdownFiles(LEGAL_SETS, LEGAL_VERSION, LEGAL_UPDATED);
    for (const [name, body] of Object.entries(files)) expect(readFileSync(join(ROOT, 'docs/legal', name), 'utf8'), name).toBe(body);
  });

  it('the legal UI strings exist in English and Japanese with the same keys', () => {
    const keys = (o: object, p = ''): string[] => Object.entries(o).flatMap(([k, v]) => typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`]);
    expect(keys(messages('ja').legal).sort()).toEqual(keys(messages('en').legal).sort());
  });
});
