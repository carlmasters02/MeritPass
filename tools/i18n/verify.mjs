#!/usr/bin/env node
// Independent machine verification of UI translations with ai& (founder request, 2026-12-13).
//
// A different model family from the translator reviews every translated string: it back-translates the string into
// English, compares the meaning with the English source and returns a verdict (ok | minor | major) with a corrected
// translation when needed. Corrections must pass the same checks as translate.mjs (ICU parses, placeholders and
// protected terms preserved), and every corrected string is re-checked once in a second pass. If the correction is
// still rated "major", the key is removed so the UI falls back to English rather than showing a doubtful string.
//
// This is machine verification, not native review: `_meta.reviewed` stays false. Results are reported as measured
// in docs/i18n-verification.md and tools/i18n/results/.
//
// Usage: tools/i18n/run.sh verify [locale ...]     (keys from the gitignored .env; never printed)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const ROOT = new URL('../..', import.meta.url).pathname;
const require = createRequire(join(ROOT, 'apps/web/package.json'));
const { IntlMessageFormat } = require(require.resolve('intl-messageformat', { paths: [join(ROOT, 'node_modules/.pnpm/intl-messageformat@12.2.1/node_modules')] }));
const MSG = join(ROOT, 'apps/web/messages');
const en = JSON.parse(readFileSync(join(MSG, 'en.json'), 'utf8'));
const LANGS = { ja: 'Japanese', zh: 'Simplified Chinese', ko: 'Korean', vi: 'Vietnamese', ne: 'Nepali', id: 'Indonesian', my: 'Burmese (Myanmar)', th: 'Thai',
  mn: 'Mongolian (Cyrillic)', si: 'Sinhala', bn: 'Bengali', es: 'Spanish', pt: 'Portuguese (Brazil)', fr: 'French' };
const REVIEWER = process.env.I18N_REVIEW_MODEL || 'deepseek-ai/deepseek-v4-pro-0813';
const KEY = process.env.AIAND_API_KEY;
if (!KEY) { console.error('AIAND_API_KEY missing'); process.exit(1); }
const PROTECTED = ['ai&', 'meritPass', 'JLPT', 'RESET DEMO'];
// Deterministic script check: letters from a script that does not belong to the locale (and is not in the English
// source, e.g. katakana examples) mark a string as corrupted, whatever the reviewer says.
const SCRIPTS = ['Han', 'Hiragana', 'Katakana', 'Hangul', 'Devanagari', 'Myanmar', 'Thai', 'Cyrillic', 'Sinhala', 'Bengali', 'Tamil', 'Arabic', 'Greek',
  'Hebrew', 'Telugu', 'Gujarati', 'Gurmukhi', 'Kannada', 'Malayalam', 'Oriya', 'Khmer', 'Lao', 'Georgian', 'Armenian', 'Ethiopic', 'Mongolian', 'Tibetan'];
const LOCALE_SCRIPTS = { ja: ['Han', 'Hiragana', 'Katakana'], zh: ['Han'], ko: ['Hangul', 'Han'], ne: ['Devanagari'], my: ['Myanmar'], th: ['Thai'],
  mn: ['Cyrillic'], si: ['Sinhala'], bn: ['Bengali'], vi: [], id: [], es: [], pt: [], fr: [] };
const scriptsOf = (s) => SCRIPTS.filter((n) => new RegExp(`\\p{Script=${n}}`, 'u').test(s));
export const foreignScripts = (src, out, locale) => { const ok = new Set([...(LOCALE_SCRIPTS[locale] ?? []), ...scriptsOf(src)]); return scriptsOf(out).filter((x) => !ok.has(x)); };
// Keys a person has decided on; the verifier still reports them but never changes them (tools/i18n/pinned.json).
const PINNED = JSON.parse(readFileSync(join(ROOT, 'tools/i18n/pinned.json'), 'utf8'));
const CHUNK = 40;

const flatten = (o, p = '') => Object.entries(o).flatMap(([k, v]) => typeof v === 'string' ? [[p + k, v]] : v && typeof v === 'object' ? flatten(v, `${p}${k}.`) : []);
const get = (o, path) => path.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o);
function set(o, path, v) { const ks = path.split('.'); let x = o; for (const k of ks.slice(0, -1)) x = x[k] ??= {}; x[ks.at(-1)] = v; }
function del(o, path) { const ks = path.split('.'); const parent = get(o, ks.slice(0, -1).join('.')) ?? (ks.length === 1 ? o : undefined); if (parent) delete parent[ks.at(-1)]; }
const vars = (s) => [...s.matchAll(/\{\s*([A-Za-z_]\w*)\s*[,}]/g)].map((m) => m[1]).sort().join(',');
function valid(src, out, locale) {
  if (typeof out !== 'string' || !out.trim()) return false;
  try { new IntlMessageFormat(out, locale); } catch { return false; }
  if (vars(src) !== vars(out)) return false;
  if ((src.match(/<\/?[A-Za-z]+>/g) ?? []).sort().join() !== (out.match(/<\/?[A-Za-z]+>/g) ?? []).sort().join()) return false;
  if (foreignScripts(src, out, locale).length) return false;
  return PROTECTED.every((w) => !src.includes(w) || out.includes(w));
}

const SCHEMA = { type: 'object', additionalProperties: false, required: ['items'], properties: { items: { type: 'array', items: {
  type: 'object', additionalProperties: false, required: ['id', 'back_translation', 'verdict', 'issue', 'fix'],
  properties: { id: { type: 'string' }, back_translation: { type: 'string' }, verdict: { type: 'string', enum: ['ok', 'minor', 'major'] }, issue: { type: 'string' }, fix: { type: 'string' } } } } } };

let usage = { in: 0, out: 0 };
async function review(locale, items) {
  const body = {
    model: REVIEWER, temperature: 0, seed: 11, reasoning_effort: 'none', max_tokens: 32000,
    messages: [
      { role: 'system', content: `You are an independent reviewer of user-interface translations from English into ${LANGS[locale]}. The app is meritPass, a fair-hiring tool used by international students and by employers in Japan. For each item:
1. back_translation: translate the TARGET string back into English literally, without looking at the source.
2. Compare it with the English SOURCE and decide the verdict:
   - "ok": same meaning, natural and clear for a native speaker.
   - "minor": meaning preserved but wording is awkward, unnatural, too formal/informal, or inconsistent with UI conventions.
   - "major": meaning changed, information missing or added, wrong language, untranslated English where a translation is expected, a broken or changed {placeholder}, or text that would confuse or mislead the user.
3. issue: one short English sentence explaining a minor or major verdict; empty for ok.
4. fix: for minor or major, a corrected ${LANGS[locale]} translation; empty for ok. Keep ICU MessageFormat syntax exactly ({n, plural, one {...} other {...}} keeps the keywords and #), keep {placeholders} unchanged, and keep meritPass, ai&, Adaption, JLPT, RESET DEMO and any Japanese example text unchanged.
Return every item with its id.` },
      { role: 'user', content: JSON.stringify(items.map((x) => ({ id: x.id, source: x.src, target: x.tr }))) },
    ],
    response_format: { type: 'json_schema', json_schema: { name: 'translation_review', strict: true, schema: SCHEMA } },
  };
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch('https://api.aiand.com/v1/chat/completions', { method: 'POST', headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (res.status === 429 || res.status >= 500) { await new Promise((r) => setTimeout(r, 3000 * (attempt + 1))); continue; }
    const j = await res.json();
    usage.in += j.usage?.prompt_tokens ?? 0; usage.out += j.usage?.completion_tokens ?? 0;
    try {
      const out = JSON.parse(j.choices[0].message.content).items;
      const byId = new Map(out.map((r) => [r.id, r]));
      if (items.every((x) => byId.has(x.id))) return byId;
    } catch { /* retry */ }
  }
  return null;
}

async function pool(tasks, n) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < tasks.length) await tasks[i++](); })); }

const targets = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(LANGS);
const date = new Date().toISOString().slice(0, 10);
const summary = {}; const details = {};
for (const locale of targets) {
  const path = join(MSG, `${locale}.json`);
  const file = JSON.parse(readFileSync(path, 'utf8'));
  const only = process.env.I18N_NS?.split(',').filter(Boolean);
  const items = flatten(file).filter(([k]) => !k.startsWith('_meta.') && (!only || only.some((n) => k.startsWith(`${n}.`)))).map(([k, tr], i) => ({ id: String(i), key: k, tr, src: get(en, k) }))
    .filter((x) => typeof x.src === 'string');
  const verdicts = new Map(); let unreviewed = 0;
  const chunks = []; for (let i = 0; i < items.length; i += CHUNK) chunks.push(items.slice(i, i + CHUNK));
  await pool(chunks.map((c) => async () => { const r = await review(locale, c); if (!r) { unreviewed += c.length; return; } for (const x of c) verdicts.set(x.key, r.get(x.id)); }), 6);
  for (const x of items) {
    const f = foreignScripts(x.src, x.tr, locale); const v = verdicts.get(x.key);
    if (f.length && v) verdicts.set(x.key, { ...v, verdict: 'major', issue: `[script check] contains ${f.join(', ')} characters. ${v.verdict === 'ok' ? '(reviewer had rated it ok)' : v.issue}`.trim() });
  }
  const pinned = PINNED[locale] ?? {};

  // Apply corrections, then re-check each corrected string once.
  const corrected = [];
  for (const x of items) {
    const v = verdicts.get(x.key);
    if (v && !pinned[x.key] && v.verdict !== 'ok' && v.fix && v.fix !== x.tr && valid(x.src, v.fix, locale)) corrected.push({ ...x, fix: v.fix });
  }
  const recheck = new Map();
  const rchunks = []; for (let i = 0; i < corrected.length; i += CHUNK) rchunks.push(corrected.slice(i, i + CHUNK));
  await pool(rchunks.map((c) => async () => { const r = await review(locale, c.map((x) => ({ ...x, tr: x.fix }))); if (r) for (const x of c) recheck.set(x.key, r.get(x.id)); }), 6);

  const log = []; let fixed = 0, dropped = 0, keptMinor = 0;
  for (const x of items) {
    const v = verdicts.get(x.key); if (!v) continue;
    const c = corrected.find((y) => y.key === x.key);
    let action = 'kept';
    if (pinned[x.key]) { if (v.verdict !== 'ok') log.push({ key: x.key, verdict: v.verdict, issue: v.issue, source: x.src, before: x.tr, backTranslation: v.back_translation, after: null, action: `pinned: ${pinned[x.key]}`, recheck: null }); continue; }
    if (c) {
      const r = recheck.get(x.key);
      if (r && r.verdict !== 'major') { set(file, x.key, c.fix); fixed++; action = 'corrected'; }
      else if (v.verdict === 'major') { del(file, x.key); dropped++; action = 'removed (English fallback)'; }
      else { keptMinor++; action = 'kept (correction not confirmed)'; }
    } else if (v.verdict === 'major') { del(file, x.key); dropped++; action = 'removed (English fallback)'; }
    else if (v.verdict === 'minor') keptMinor++;
    if (v.verdict !== 'ok') log.push({ key: x.key, verdict: v.verdict, issue: v.issue, source: x.src, before: x.tr, backTranslation: v.back_translation, after: action === 'corrected' ? c.fix : null, action, recheck: recheck.get(x.key)?.verdict ?? null });
  }
  const counts = { checked: verdicts.size, unreviewed, ok: [...verdicts.values()].filter((v) => v.verdict === 'ok').length,
    minor: [...verdicts.values()].filter((v) => v.verdict === 'minor').length, major: [...verdicts.values()].filter((v) => v.verdict === 'major').length,
    corrected: fixed, removedToEnglish: dropped, minorKept: keptMinor };
  file._meta = { ...(file._meta ?? { source: 'en', reviewed: false, note: 'Team-written; native review pending.' }),
    machineVerified: { model: REVIEWER, date, method: 'back-translation + meaning check + Unicode script check; corrections re-checked', ...counts, ...(process.env.I18N_NS ? { scope: `namespaces: ${process.env.I18N_NS}` } : {}),
      history: [...(file._meta?.machineVerified?.history ?? []), ...(file._meta?.machineVerified ? [(({ history, ...h }) => h)(file._meta.machineVerified)] : [])] } };
  const { _meta, ...rest } = file;
  writeFileSync(path, JSON.stringify({ _meta, ...rest }, null, 2) + '\n');
  summary[locale] = counts; details[locale] = log;
  console.log(`${locale}: ${JSON.stringify(counts)}`);
}
mkdirSync(join(ROOT, 'tools/i18n/results'), { recursive: true });
const out = join(ROOT, `tools/i18n/results/verify-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
writeFileSync(out, JSON.stringify({ date, reviewer: REVIEWER, usage, summary, details }, null, 2) + '\n');
console.log(`tokens in ${usage.in}, out ${usage.out}; results: ${out.replace(ROOT, '')}`);
