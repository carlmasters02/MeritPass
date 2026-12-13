#!/usr/bin/env node
// Writes docs/legal/*.md from the app's legal content (apps/web/src/content/legal), so the documents can be read on
// GitHub. Node 24 loads the .ts sources directly (type stripping). `pnpm legal:export`; a unit test fails when stale.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('../..', import.meta.url).pathname;
const SRC = join(ROOT, 'apps/web/src/content/legal');
const OUT = join(ROOT, 'docs/legal');
const { en } = await import(join(SRC, 'en.ts'));
const { ja } = await import(join(SRC, 'ja.ts'));
const { LEGAL_VERSION, LEGAL_UPDATED } = await import(join(SRC, 'meta.ts'));
const { legalMarkdownFiles } = await import(join(SRC, 'markdown.ts'));

const files = legalMarkdownFiles({ en, ja }, LEGAL_VERSION, LEGAL_UPDATED);
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (f.endsWith('.md') && !(f in files)) rmSync(join(OUT, f));
for (const [name, body] of Object.entries(files)) writeFileSync(join(OUT, name), body);
console.log(`docs/legal: ${Object.keys(files).length} files written`);
