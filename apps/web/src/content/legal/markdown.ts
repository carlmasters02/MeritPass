import type { Block, LegalDoc, LegalSet } from './types';

// Renders a legal document as GitHub-flavoured Markdown for docs/legal/ (tools/legal/export-md.mjs).
// Internal links (/legal/x) become links to the sibling Markdown file in the same language.
// No runtime imports: Node loads this file directly with type stripping.

const cell = (s: string) => s.replace(/\|/g, '\\|');

function inline(s: string, lang: string) {
  return s.replace(/\]\(\/legal\/([a-z]+)\)/g, (_m, slug: string) => `](${slug}.${lang}.md)`);
}

function block(b: Block, lang: string): string {
  if (typeof b === 'string') return inline(b, lang);
  if ('list' in b) return b.list.map((x) => `- ${inline(x, lang)}`).join('\n');
  const { head, rows } = b.table;
  return [`| ${head.map(cell).join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map((c) => cell(inline(c, lang))).join(' | ')} |`)].join('\n');
}

export function toMarkdown(set: LegalSet, doc: LegalDoc, lang: string, meta: { version: string; updated: string; label: string }): string {
  const parts = [
    '<!-- Generated from apps/web/src/content/legal by `pnpm legal:export`. Edit the source, not this file. -->',
    `# ${doc.title}`,
    `${meta.label}`,
    `> **${set.status.title}.** ${set.status.body}`,
  ];
  if (set.translationNote) parts.push(`> ${set.translationNote}`);
  parts.push(doc.summary);
  for (const s of doc.sections) parts.push(`## ${s.title}`, ...s.blocks.map((b) => block(b, lang)));
  return parts.join('\n\n') + '\n';
}

type Sets = { en: LegalSet; ja: LegalSet };
const SLUGS = ['terms', 'privacy', 'accessibility', 'ai'] as const;

function versionLabel(lang: 'en' | 'ja', version: string, updated: string) {
  const [y, m, d] = updated.split('-').map(Number);
  if (lang === 'ja') return `第${version}版（${y}年${m}月${d}日更新）`;
  const month = new Date(Date.UTC(y!, m! - 1, d)).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' });
  return `Version ${version}, updated ${d} ${month} ${y}`;
}

/** Every file under docs/legal/, keyed by file name. Used by the export script and by the unit test that keeps them in sync. */
export function legalMarkdownFiles(sets: Sets, version: string, updated: string): Record<string, string> {
  const files: Record<string, string> = {};
  const index = [
    '<!-- Generated from apps/web/src/content/legal by `pnpm legal:export`. Edit the source, not this file. -->',
    '# meritPass policies',
    `The same documents the app shows at \`/[locale]/legal\`. ${versionLabel('en', version, updated)}.`,
    `> **${sets.en.status.title}.** ${sets.en.status.body}`,
    '| Document | English | 日本語 |',
    '|---|---|---|',
  ];
  for (const slug of SLUGS) {
    for (const lang of ['en', 'ja'] as const) {
      const set = sets[lang];
      files[`${slug}.${lang}.md`] = toMarkdown(set, set.docs[slug], lang, { version, updated, label: versionLabel(lang, version, updated) });
    }
    index.push(`| ${sets.en.docs[slug].title} | [${sets.en.docs[slug].title}](${slug}.en.md) | [${sets.ja.docs[slug].title}](${slug}.ja.md) |`);
  }
  index.push('What still needs a lawyer, and the placeholders to fill before launch, are listed in [docs/LEGAL.md](../LEGAL.md).');
  files['README.md'] = index.join('\n\n') + '\n';
  return files;
}
