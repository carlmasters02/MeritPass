// Legal documents are structured content (not UI strings): one file per language, rendered by the app at
// /[locale]/legal/* and exported to docs/legal/*.md for readers of the repository (tools/legal/export-md.mjs).
// Inline syntax inside strings: **bold** and [text](href). Internal links start with /legal/.
// Keep these files free of runtime imports so Node can load them directly (type stripping).

export type DocSlug = 'terms' | 'privacy' | 'accessibility' | 'ai';
export type Block = string | { list: string[] } | { table: { head: string[]; rows: string[][] } };
export type Section = { id: string; title: string; blocks: Block[] };
export type LegalDoc = { title: string; summary: string; sections: Section[] };
export type LegalSet = {
  /** Shown above every document in this language when it is a translation that has not been reviewed. */
  translationNote?: string;
  status: { title: string; body: string };
  docs: Record<DocSlug, LegalDoc>;
};
