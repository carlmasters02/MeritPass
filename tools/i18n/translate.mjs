#!/usr/bin/env node
// Machine-translates the student-facing UI namespaces into the additional student languages with ai&.
// Usage: tools/i18n/run.sh [locale ...]   (keys from the gitignored .env; never printed)
// Every string is validated: ICU syntax must parse and placeholders must match the English source; anything that
// fails is dropped so the UI falls back to English. Output files are marked as machine-translated, review pending.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const ROOT = new URL('../..', import.meta.url).pathname;
const require = createRequire(join(ROOT, 'apps/web/package.json'));
const { IntlMessageFormat } = require(require.resolve('intl-messageformat', { paths: [join(ROOT, 'node_modules/.pnpm/intl-messageformat@12.2.1/node_modules')] }));
const MSG = join(ROOT, 'apps/web/messages');
const en = JSON.parse(readFileSync(join(MSG, 'en.json'), 'utf8'));
const ALL_NAMESPACES = ['common', 'shell', 'landing', 'auth', 'pub', 'student', 'player', 'results', 'levels', 'errors', 'provenance', 'transition', 'langMenu', 'legal', 'integrity'];
// I18N_NS=transition,... translates only those namespaces (keeps every other namespace, including earlier verified corrections, untouched).
const NAMESPACES = process.env.I18N_NS ? process.env.I18N_NS.split(',').filter((n) => ALL_NAMESPACES.includes(n)) : ALL_NAMESPACES;
const LANGS = { zh: 'Simplified Chinese', ko: 'Korean', vi: 'Vietnamese', ne: 'Nepali', id: 'Indonesian', my: 'Burmese (Myanmar)', th: 'Thai',
  mn: 'Mongolian (Cyrillic)', si: 'Sinhala', bn: 'Bengali', es: 'Spanish', pt: 'Portuguese (Brazil)', fr: 'French' };
const MODEL = process.env.AI_MODEL_ANALYSIS || 'google/gemma-4-31b-it';
const KEY = process.env.AIAND_API_KEY;
if (!KEY) { console.error('AIAND_API_KEY missing'); process.exit(1); }

const schemaOf = (v) => typeof v === 'string' ? { type: 'string', minLength: 1 }
  : { type: 'object', additionalProperties: false, required: Object.keys(v), properties: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, schemaOf(x)])) };
const SCRIPTS = ['Han', 'Hiragana', 'Katakana', 'Hangul', 'Devanagari', 'Myanmar', 'Thai', 'Cyrillic', 'Sinhala', 'Bengali', 'Tamil', 'Arabic', 'Greek',
  'Hebrew', 'Telugu', 'Gujarati', 'Gurmukhi', 'Kannada', 'Malayalam', 'Oriya', 'Khmer', 'Lao', 'Georgian', 'Armenian', 'Ethiopic', 'Mongolian', 'Tibetan'];
const LOCALE_SCRIPTS = { zh: ['Han'], ko: ['Hangul', 'Han'], ne: ['Devanagari'], my: ['Myanmar'], th: ['Thai'], mn: ['Cyrillic'], si: ['Sinhala'], bn: ['Bengali'] };
const scriptsOf = (s) => SCRIPTS.filter((n) => new RegExp(`\\p{Script=${n}}`, 'u').test(s));
// Rich-text tags such as <terms>…</terms> must come back unchanged (they become links).
const tags = (s) => (s.match(/<\/?[A-Za-z]+>/g) ?? []).sort().join(',');
const vars = (s) => [...s.matchAll(/\{\s*([A-Za-z_]\w*)\s*[,}]/g)].map((m) => m[1]).sort().join(',');
function validate(src, out, locale, path = '') {
  if (typeof src === 'string') {
    if (typeof out !== 'string' || !out.trim()) return undefined;
    try { new IntlMessageFormat(out, locale); } catch { console.warn(`  ICU parse failed ${locale}:${path}`); return undefined; }
    if (vars(src) !== vars(out)) { console.warn(`  placeholder mismatch ${locale}:${path}`); return undefined; }
    if (tags(src) !== tags(out)) { console.warn(`  tag mismatch ${locale}:${path}`); return undefined; }
    const allowed = new Set([...(LOCALE_SCRIPTS[locale] ?? []), ...scriptsOf(src)]);
    if (scriptsOf(out).some((x) => !allowed.has(x))) { console.warn(`  foreign script ${locale}:${path}`); return undefined; }
    if (/\b(ai&|meritPass|JLPT|RESET DEMO)\b/.test(src) && !['ai&', 'meritPass', 'JLPT', 'RESET DEMO'].every((w) => !src.includes(w) || out.includes(w))) return undefined;
    return out;
  }
  if (!out || typeof out !== 'object') return undefined;
  const r = {};
  for (const [k, v] of Object.entries(src)) { const x = validate(v, out[k], locale, `${path}.${k}`); if (x !== undefined) r[k] = x; }
  return Object.keys(r).length ? r : undefined;
}

async function translate(ns, locale) {
  const body = {
    model: MODEL, temperature: 0.2, seed: 7, max_tokens: 16000,
    messages: [
      { role: 'system', content: `You translate user-interface strings for meritPass, a fair-hiring app used by international students applying to employers in Japan. Translate from English into ${LANGS[locale]}. Rules: keep the JSON keys; translate only values; keep ICU MessageFormat syntax exactly (for example {n, plural, one {...} other {...}} keeps "plural", "one", "other" and the # sign; translate only the words inside the braces), keep placeholders like {name} unchanged, keep tags like <terms>…</terms> with the same tag names around the translated words, keep product names (meritPass, ai&, Adaption), "JLPT", "RESET DEMO", katakana examples and Japanese text unchanged. Use clear, friendly, plain language suitable for students. Sentence case.` },
      { role: 'user', content: JSON.stringify(en[ns]) },
    ],
    response_format: { type: 'json_schema', json_schema: { name: `ui_${ns}`, strict: true, schema: schemaOf(en[ns]) } },
  };
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch('https://api.aiand.com/v1/chat/completions', { method: 'POST', headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (res.status === 429 || res.status >= 500) { await new Promise((r) => setTimeout(r, 2000 * (attempt + 1))); continue; }
    const j = await res.json();
    try { return { out: JSON.parse(j.choices[0].message.content), usage: j.usage }; } catch { return { out: null, usage: j.usage }; }
  }
  return { out: null, usage: null };
}

const targets = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(LANGS);
const jobs = targets.flatMap((l) => NAMESPACES.map((ns) => ({ l, ns })));
const results = Object.fromEntries(targets.map((l) => [l, {}]));
let tokens = 0, i = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (i < jobs.length) {
    const { l, ns } = jobs[i++];
    const { out, usage } = await translate(ns, l);
    tokens += (usage?.prompt_tokens ?? 0) + (usage?.completion_tokens ?? 0);
    const v = out ? validate(en[ns], out, l, ns) : undefined;
    if (v) results[l][ns] = v; else console.warn(`  ${l}:${ns} failed — English fallback`);
  }
}));
for (const l of targets) {
  const p = join(MSG, `${l}.json`);
  const prev = existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : {};
  const file = { _meta: { machineTranslated: true, model: MODEL, source: 'en', reviewed: false, generated: new Date().toISOString().slice(0, 10), note: 'Machine-translated with ai&; native review pending. Missing keys fall back to English.' }, ...prev, ...results[l] };
  writeFileSync(p, JSON.stringify(file, null, 2) + '\n');
  console.log(`${l}: ${Object.keys(results[l]).length}/${NAMESPACES.length} namespaces`);
}
console.log(`tokens used: ${tokens}`);
