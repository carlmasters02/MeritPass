// @meritpass/identity-kit — deterministic international name handling (PROJECT_SPEC.md §24).
// Pure functions, no app or AI dependencies. The legal name is never rewritten; every transform returns
// { value, transformations[], warnings[] } so the student can see exactly what changed and approve it.
import Encoding from 'encoding-japanese';
import { toHiragana, toKatakana } from 'wanakana';

export interface Transformation { code: string; detail?: string }
export interface TransformResult { value: string; transformations: Transformation[]; warnings: string[] }

export const LEGAL_NAME_MAX = 200;

// ---------- character classes ----------
const APOSTROPHES = "'’ʼ‘`´′"; // ' ’ ʼ ‘ ` ´ ′
const HYPHENS = '-‐‑‒–—−﹣－'; // - ‐ ‑ ‒ – — − ﹣ －
const MIDDLE_DOTS = '・·･'; // ・ · ･
const PERIODS = '.．';
const isWhiteSpace = (c: string) => /^[\s\u0085]$/u.test(c);

export interface LegalNameIssue { code: 'empty' | 'too_long' | 'control_character' | 'unassigned' | 'private_use' | 'char_not_allowed'; position?: number; char?: string; codePoint?: string }
export interface LegalNameResult { ok: boolean; value: string; errors: LegalNameIssue[]; warnings: string[] }

/** FR-ID-01/02: trims only leading/trailing white space; validates every code point; never changes anything else. */
export function validateLegalName(input: string): LegalNameResult {
  const chars = Array.from(input);
  let start = 0, end = chars.length;
  while (start < end && isWhiteSpace(chars[start]!)) start++;
  while (end > start && isWhiteSpace(chars[end - 1]!)) end--;
  const kept = chars.slice(start, end);
  const value = kept.join('');
  const errors: LegalNameIssue[] = [];
  const warnings: string[] = [];
  if (kept.length === 0) errors.push({ code: 'empty' });
  if (kept.length > LEGAL_NAME_MAX) errors.push({ code: 'too_long', position: LEGAL_NAME_MAX + 1 });
  kept.forEach((ch, i) => {
    const cp = `U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`;
    const pos = i + 1;
    if (/\p{Cc}|\p{Cf}/u.test(ch)) errors.push({ code: 'control_character', position: pos, codePoint: cp });
    else if (/\p{Cn}|\p{Cs}/u.test(ch)) errors.push({ code: 'unassigned', position: pos, codePoint: cp });
    else if (/\p{Co}/u.test(ch)) errors.push({ code: 'private_use', position: pos, codePoint: cp });
    else if (/[\p{L}\p{M}\p{Zs}]/u.test(ch) || (APOSTROPHES + HYPHENS + MIDDLE_DOTS + PERIODS).includes(ch)) return;
    else if (/\p{Nd}/u.test(ch)) { if (!warnings.includes('contains_digits')) warnings.push('contains_digits'); }
    else errors.push({ code: 'char_not_allowed', position: pos, char: ch, codePoint: cp });
  });
  if (value !== value.normalize('NFC')) warnings.push('not_nfc');
  return { ok: errors.length === 0, value, errors, warnings };
}

/** Comparison key only (never displayed): NFC, lower case, collapsed white space (§24.3). */
export function legalNameKey(name: string): string {
  return name.normalize('NFC').toLowerCase().replace(/[\s　]+/gu, ' ').trim();
}

/** `nfc` representation: offered only when NFC differs from input. */
export function toNfc(name: string): TransformResult | null {
  const v = name.normalize('NFC');
  return v === name ? null : { value: v, transformations: [{ code: 'nfc_composed' }], warnings: ['looks_identical_encoded_differently'] };
}

// ---------- analyze ----------
const SCRIPTS: [string, RegExp][] = [
  ['Latin', /\p{Script=Latin}/u], ['Han', /\p{Script=Han}/u], ['Hiragana', /\p{Script=Hiragana}/u],
  ['Katakana', /\p{Script=Katakana}/u], ['Hangul', /\p{Script=Hangul}/u], ['Cyrillic', /\p{Script=Cyrillic}/u],
  ['Arabic', /\p{Script=Arabic}/u], ['Thai', /\p{Script=Thai}/u], ['Devanagari', /\p{Script=Devanagari}/u],
];

export function sjisNonEncodable(s: string): string[] {
  const bad: string[] = [];
  for (const ch of Array.from(s)) {
    const sjis = Encoding.convert(Encoding.stringToCode(ch), { to: 'SJIS', from: 'UNICODE' });
    const back = Encoding.codeToString(Encoding.convert(sjis, { to: 'UNICODE', from: 'SJIS' }));
    if (back !== ch && !bad.includes(ch)) bad.push(ch);
  }
  return bad;
}

export function analyze(name: string) {
  const scripts = new Set<string>();
  for (const ch of Array.from(name)) {
    if (!/[\p{L}\p{M}]/u.test(ch)) continue;
    const hit = SCRIPTS.find(([, re]) => re.test(ch));
    scripts.add(hit ? hit[0] : 'other');
  }
  const graphemes = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(name)].length;
  const nonSjis = sjisNonEncodable(name);
  return {
    scripts: [...scripts],
    graphemes,
    codePoints: Array.from(name).length,
    utf16Length: name.length,
    sjisEncodable: nonSjis.length === 0,
    sjisNonEncodable: nonSjis,
    hasCombiningMarks: /\p{M}/u.test(name),
    hasFullWidth: /[！-～　]/u.test(name),
    hasHalfWidthKana: /[｡-ﾟ]/u.test(name),
  };
}

// ---------- width ----------
/** ASCII → full-width, space → ideographic space, half-width katakana → full-width (dakuten composed). */
export function toFullWidth(s: string): TransformResult {
  const t = new Set<string>();
  // Half-width katakana runs: NFKC is declared for this transform only (§24.3) — it composes ｶﾞ → ガ.
  let v = s.replace(/[｡-ﾟ]+/gu, (run) => { t.add('halfwidth_kana_to_fullwidth'); return run.normalize('NFKC'); });
  v = Array.from(v).map((ch) => {
    const c = ch.codePointAt(0)!;
    if (c >= 0x21 && c <= 0x7e) { t.add('ascii_to_fullwidth'); return String.fromCodePoint(c + 0xfee0); }
    if (ch === ' ') { t.add('space_to_ideographic'); return '　'; }
    if (c > 0x7e && !/[！-～　]/u.test(ch) && !/[\p{Script=Katakana}\p{Script=Hiragana}\p{Script=Han}ー]/u.test(ch)) t.add('unchanged_non_ascii');
    return ch;
  }).join('');
  return { value: v, transformations: [...t].map((code) => ({ code })), warnings: [] };
}

const HW_KANA = '｡｢｣､･ｦｧｨｩｪｫｬｭｮｯｰ' +
  'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄ' +
  'ﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘ' +
  'ﾙﾚﾛﾜﾝ';
const FW_KANA = Array.from(HW_KANA).map((c) => c.normalize('NFKC')).join('');

/** Full-width ASCII → ASCII, ideographic space → space; katakana → half-width only with `kana: 'halfwidth'`. */
export function toHalfWidth(s: string, opts: { kana?: 'keep' | 'halfwidth' } = {}): TransformResult {
  const t = new Set<string>();
  const out: string[] = [];
  for (const ch of Array.from(s)) {
    const c = ch.codePointAt(0)!;
    if (c >= 0xff01 && c <= 0xff5e) { t.add('fullwidth_to_ascii'); out.push(String.fromCodePoint(c - 0xfee0)); continue; }
    if (ch === '　') { t.add('fullwidth_to_ascii'); out.push(' '); continue; }
    if (opts.kana === 'halfwidth' && /[\p{Script=Katakana}ー・、。「」]/u.test(ch)) {
      const d = ch.normalize('NFD');
      const base = d[0]!, mark = d.slice(1);
      const i = FW_KANA.indexOf(base);
      if (i >= 0) {
        t.add('kana_to_halfwidth');
        out.push(Array.from(HW_KANA)[i]! + (mark === '゙' ? 'ﾞ' : mark === '゚' ? 'ﾟ' : ''));
        continue;
      }
    }
    out.push(ch);
  }
  return { value: out.join(''), transformations: [...t].map((code) => ({ code })), warnings: [] };
}

// ---------- ASCII folding ----------
const LETTER_TABLE: Record<string, string> = {
  'ß': 'ss', 'Æ': 'AE', 'æ': 'ae', 'Ø': 'O', 'ø': 'o', 'Đ': 'D', 'đ': 'd', 'Ł': 'L', 'ł': 'l', 'Þ': 'Th', 'þ': 'th',
  'Œ': 'OE', 'œ': 'oe', 'ı': 'i', 'Ħ': 'H', 'ħ': 'h', 'Ŋ': 'Ng', 'ŋ': 'ng',
};

export function asciiFold(s: string): TransformResult & { requiresUserInput: boolean } {
  const transformations: Transformation[] = [];
  const seen = new Set<string>();
  const add = (code: string) => { if (!seen.has(code)) { seen.add(code); transformations.push({ code }); } };
  let requiresUserInput = false;
  const out: string[] = [];
  for (const ch of Array.from(s.normalize('NFC'))) {
    if (LETTER_TABLE[ch]) { add(`letter_substituted:${ch}→${LETTER_TABLE[ch]}`); out.push(LETTER_TABLE[ch]); continue; }
    if (APOSTROPHES.includes(ch)) { if (ch !== "'") add('punctuation_normalized'); out.push("'"); continue; }
    if (HYPHENS.includes(ch)) { if (ch !== '-') add('punctuation_normalized'); out.push('-'); continue; }
    if (ch === '　' || /\p{Zs}/u.test(ch)) { out.push(' '); continue; }
    const stripped = ch.normalize('NFD').replace(/\p{Mn}/gu, '');
    if (stripped !== ch && /^[\x20-\x7e]+$/.test(stripped)) { add(`diacritic_removed:${ch}`); out.push(stripped); continue; }
    if (/^[\x20-\x7e]$/.test(ch)) { out.push(ch); continue; }
    requiresUserInput = true; // non-Latin scripts are never transliterated by code
    out.push(ch);
  }
  if (requiresUserInput) add('non_latin_unhandled');
  return { value: out.join(''), transformations, warnings: requiresUserInput ? ['requires_user_input'] : [], requiresUserInput };
}

// ---------- kana ----------
const KANA_ONLY = /^[\p{Script=Hiragana}\p{Script=Katakana}ー・　 ]+$/u;

export function kanaConvert(s: string, to: 'katakana' | 'hiragana'): TransformResult & { ok: boolean } {
  if (!KANA_ONLY.test(s)) return { ok: false, value: s, transformations: [], warnings: ['not_kana_only'] };
  const value = to === 'katakana' ? toKatakana(s, { passRomaji: true }) : toHiragana(s, { passRomaji: true });
  return { ok: true, value, transformations: value === s ? [] : [{ code: to === 'katakana' ? 'hiragana_to_katakana' : 'katakana_to_hiragana' }], warnings: [] };
}

// ---------- parts ----------
export type PartRole = 'given' | 'family' | 'patronymic' | 'particle' | 'other';
export interface NamePart { text: string; role: PartRole | null }

/** Proposes tokens split on white space; never decides roles (§24.4). */
export function splitParts(name: string): { parts: NamePart[]; isMononym: boolean } {
  const parts = name.trim().split(/[\s　]+/u).filter(Boolean).map((text) => ({ text, role: null }));
  return { parts, isMononym: parts.length === 1 };
}

// ---------- constraint profiles (§24.6 — simulations, not claims about any external system) ----------
export type Charset = 'fw_katakana' | 'ascii_upper' | 'ascii' | 'sjis' | 'latin_name' | 'any';
export interface ConstraintProfile { id: string; charset: Charset; maxLength: number; perPart: boolean; splitRequired: boolean; uppercase?: boolean }

export const PRESETS: Record<string, ConstraintProfile> = {
  fw_katakana_20_split: { id: 'fw_katakana_20_split', charset: 'fw_katakana', maxLength: 20, perPart: true, splitRequired: true },
  hw_upper_latin_30: { id: 'hw_upper_latin_30', charset: 'ascii_upper', maxLength: 30, perPart: false, splitRequired: false, uppercase: true },
  sjis_any_30: { id: 'sjis_any_30', charset: 'sjis', maxLength: 30, perPart: false, splitRequired: false },
  latin_split_required: { id: 'latin_split_required', charset: 'latin_name', maxLength: 200, perPart: false, splitRequired: true },
};

const CHARSET_TEST: Record<Exclude<Charset, 'sjis' | 'any'>, RegExp> = {
  fw_katakana: /^[ァ-ヺー・　]$/u,
  ascii_upper: /^[A-Z ]$/,
  ascii: /^[\x20-\x7e]$/,
  latin_name: /^[A-Za-z '-]$/,
};

export interface ConstraintFailure { code: string; position?: number; char?: string; part?: number; limit?: number }

export function checkConstraints(value: string, profile: ConstraintProfile): { ok: boolean; failures: ConstraintFailure[] } {
  const failures: ConstraintFailure[] = [];
  const chars = Array.from(value);
  if (profile.charset === 'sjis') {
    for (const ch of sjisNonEncodable(value)) failures.push({ code: `charset_violation:${ch}`, char: ch, position: chars.indexOf(ch) + 1 });
  } else if (profile.charset !== 'any') {
    const re = CHARSET_TEST[profile.charset];
    chars.forEach((ch, i) => { if (!re.test(ch)) failures.push({ code: `charset_violation:${ch}`, char: ch, position: i + 1 }); });
  }
  // Katakana names conventionally separate parts with 「・」; Latin names with spaces.
  const parts = value.split(profile.charset === 'fw_katakana' ? /[ 　・]+/u : /[ 　]+/u).filter(Boolean);
  if (profile.splitRequired && parts.length < 2) failures.push({ code: 'split_required_missing' });
  if (profile.perPart) parts.forEach((p, i) => { if (Array.from(p).length > profile.maxLength) failures.push({ code: 'too_long', part: i + 1, limit: profile.maxLength }); });
  else if (chars.length > profile.maxLength) failures.push({ code: 'too_long', limit: profile.maxLength });
  return { ok: failures.length === 0, failures };
}

export interface Representation { kind: string; value: string; status: 'suggested' | 'approved' | 'rejected' }

/**
 * From APPROVED representations (and the legal name), report which satisfy the profile. If none fit, explain what
 * would be needed. Mononyms get a neutral explanation of common workarounds — never a fabricated name part (§24.6).
 */
export function fitProfile(identity: { legalName: string; representations: Representation[] }, profile: ConstraintProfile) {
  const approved = identity.representations.filter((r) => r.status === 'approved');
  // Capital-letter forms are a fixed, lossless transform of an approved Latin form (common in Japanese systems).
  const upper = profile.uppercase ? approved.filter((r) => r.kind === 'ascii_folded').map((r) => ({ kind: 'ascii_folded_upper', value: r.value.toUpperCase() })) : [];
  const candidates = [{ kind: 'legal_name', value: identity.legalName }, ...approved, ...upper];
  const results = candidates.map((c) => ({ kind: c.kind, value: c.value, ...checkConstraints(c.value, profile) }));
  const fits = results.filter((r) => r.ok).map(({ kind, value }) => ({ kind, value }));
  const notes: string[] = [];
  if (profile.splitRequired && splitParts(identity.legalName).isMononym) notes.push('mononym_split_workarounds_confirm_with_employer');
  if (!fits.length) {
    if (profile.charset === 'fw_katakana') notes.push('needs_approved_katakana_reading');
    if (profile.charset === 'ascii_upper' || profile.charset === 'latin_name') notes.push('needs_approved_ascii_representation');
    if (results.some((r) => r.failures.some((f) => f.code === 'too_long'))) notes.push('shorter_form_may_be_needed_confirm_with_employer');
  }
  return { profile: profile.id, fits, results, notes };
}

/** Deterministic representations offered for approval (FR-ID-05). Kana conversions need user-entered kana. */
export function deterministicRepresentations(legalName: string) {
  const reps: { kind: 'nfc' | 'fullwidth' | 'halfwidth' | 'ascii_folded'; result: TransformResult }[] = [];
  const nfc = toNfc(legalName);
  if (nfc) reps.push({ kind: 'nfc', result: nfc });
  const base = legalName.normalize('NFC');
  const fw = toFullWidth(base);
  if (fw.value !== base) reps.push({ kind: 'fullwidth', result: fw });
  const hw = toHalfWidth(base);
  if (hw.value !== base) reps.push({ kind: 'halfwidth', result: hw });
  const af = asciiFold(base);
  if (af.value !== base || af.requiresUserInput) reps.push({ kind: 'ascii_folded', result: af });
  return reps;
}
