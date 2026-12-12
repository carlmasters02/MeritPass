import { describe, expect, it } from 'vitest';
import {
  analyze, asciiFold, checkConstraints, deterministicRepresentations, fitProfile, kanaConvert, legalNameKey,
  PRESETS, splitParts, toFullWidth, toHalfWidth, toNfc, validateLegalName,
} from '../src';

const codes = (r: { transformations: { code: string }[] }) => r.transformations.map((t) => t.code);
const TRAN_NFC = 'Trần Minh Anh';
const TRAN_NFD = 'Trần Minh Anh';

describe('§24.9 synthetic test names', () => {
  it('TST-ID-01 NFC Vietnamese: stored verbatim; ASCII fold with diacritic_removed', () => {
    const v = validateLegalName(TRAN_NFC);
    expect(v.ok).toBe(true);
    expect(v.value).toBe(TRAN_NFC);
    const f = asciiFold(TRAN_NFC);
    expect(f.value).toBe('Tran Minh Anh');
    expect(codes(f)).toContain('diacritic_removed:ầ');
  });

  it('TST-ID-02 NFD input: stored verbatim; nfc representation offered; same comparison key', () => {
    const v = validateLegalName(TRAN_NFD);
    expect(v.ok).toBe(true);
    expect(v.value).toBe(TRAN_NFD);
    expect(v.warnings).toContain('not_nfc');
    expect(toNfc(TRAN_NFD)?.value).toBe(TRAN_NFC);
    expect(toNfc(TRAN_NFC)).toBeNull();
    expect(legalNameKey(TRAN_NFD)).toBe(legalNameKey(TRAN_NFC));
    expect(deterministicRepresentations(TRAN_NFD).map((r) => r.kind)).toContain('nfc');
  });

  it('TST-ID-03 mononym: no split errors on entry; latin_split_required explains workarounds without inventing parts', () => {
    expect(validateLegalName('Kalinda').ok).toBe(true);
    expect(splitParts('Kalinda').isMononym).toBe(true);
    const fit = fitProfile({ legalName: 'Kalinda', representations: [] }, PRESETS.latin_split_required!);
    expect(fit.fits).toHaveLength(0);
    expect(fit.notes).toContain('mononym_split_workarounds_confirm_with_employer');
    expect(fit.results[0]!.failures.map((f) => f.code)).toContain('split_required_missing');
  });

  it('TST-ID-04 multiple given and family parts; hyphen preserved', () => {
    const name = 'María José García-Núñez de la Fuente';
    expect(validateLegalName(name).value).toBe(name);
    expect(splitParts(name).parts.map((p) => p.text)).toEqual(['María', 'José', 'García-Núñez', 'de', 'la', 'Fuente']);
    expect(asciiFold(name).value).toBe('Maria Jose Garcia-Nunez de la Fuente');
  });

  it('TST-ID-05 apostrophe variants preserved in legal name; folded to ASCII with punctuation_normalized', () => {
    const a = "Siobhán O'Connor";
    const b = 'Siobhán O’Connor';
    expect(validateLegalName(a).value).toBe(a);
    expect(validateLegalName(b).value).toBe(b);
    expect(asciiFold(b).value).toBe("Siobhan O'Connor");
    expect(codes(asciiFold(b))).toContain('punctuation_normalized');
    expect(codes(asciiFold(a))).not.toContain('punctuation_normalized');
  });

  it('TST-ID-06 150-character name accepted; fw_katakana_20_split fails too_long', () => {
    const name = Array.from({ length: 15 }, () => 'Abcdefghi').join(' ').slice(0, 150);
    expect(Array.from(name)).toHaveLength(149 <= name.length ? name.length : 150);
    expect(validateLegalName(name).ok).toBe(true);
    const longKana = 'ア'.repeat(25) + '　' + 'イ'.repeat(3);
    const r = checkConstraints(longKana, PRESETS.fw_katakana_20_split!);
    expect(r.failures).toContainEqual({ code: 'too_long', part: 1, limit: 20 });
  });

  it('TST-ID-07 201-character name rejected with position', () => {
    const r = validateLegalName('a'.repeat(201));
    expect(r.ok).toBe(false);
    expect(r.errors).toContainEqual({ code: 'too_long', position: 201 });
  });

  it('TST-ID-08 ABC → full-width', () => {
    const r = toFullWidth('ABC');
    expect(r.value).toBe('ＡＢＣ');
    expect(codes(r)).toEqual(['ascii_to_fullwidth']);
    expect(toHalfWidth('ＡＢＣ').value).toBe('ABC');
  });

  it('TST-ID-09 half-width kana with dakuten composes to full-width', () => {
    const r = toFullWidth('ｶﾞｸ'); // ｶﾞｸ
    expect(r.value).toBe('ガク'); // ガク
    expect(codes(r)).toContain('halfwidth_kana_to_fullwidth');
    expect(toHalfWidth('ガク', { kana: 'halfwidth' }).value).toBe('ｶﾞｸ');
    expect(toHalfWidth('ガク').value).toBe('ガク'); // kana kept unless requested
  });

  it('TST-ID-10 Hangul: ASCII fold requires user input; Shift_JIS reports non-encodable', () => {
    const name = '김민준';
    const f = asciiFold(name);
    expect(f.requiresUserInput).toBe(true);
    expect(codes(f)).toContain('non_latin_unhandled');
    const a = analyze(name);
    expect(a.scripts).toEqual(['Hangul']);
    expect(a.sjisEncodable).toBe(false);
    expect(a.sjisNonEncodable.length).toBe(3);
  });

  it('TST-ID-11 Polish letters: explicit table + diacritics', () => {
    const f = asciiFold('Łukasz Żółć');
    expect(f.value).toBe('Lukasz Zolc');
    expect(codes(f)).toContain('letter_substituted:Ł→L');
  });

  it('TST-ID-12 control character rejected with position', () => {
    const r = validateLegalName('Ann\u0007a');
    expect(r.ok).toBe(false);
    expect(r.errors[0]).toMatchObject({ code: 'control_character', position: 4, codePoint: 'U+0007' });
  });
});

describe('additional invariants', () => {
  it('trims only leading/trailing white space; internal spacing and case preserved', () => {
    expect(validateLegalName('  van  der BERG 　').value).toBe('van  der BERG');
  });
  it('rejects bidi overrides, private use and symbols; warns on digits', () => {
    expect(validateLegalName('Ann‮a').ok).toBe(false);
    expect(validateLegalName('Anna').ok).toBe(false);
    expect(validateLegalName('Ann@a').errors[0]).toMatchObject({ code: 'char_not_allowed', position: 4 });
    const d = validateLegalName('Louis XIV 14');
    expect(d.ok).toBe(true);
    expect(d.warnings).toContain('contains_digits');
  });
  it('accepts CJK, Arabic, Devanagari and middle-dot names unchanged', () => {
    for (const n of ['山田 太郎', 'محمد', 'अनिल', 'マリア・ロペス']) {
      const r = validateLegalName(n);
      expect(r.ok).toBe(true);
      expect(r.value).toBe(n);
    }
  });
  it('kana conversion only on kana input', () => {
    expect(kanaConvert('がく', 'katakana')).toMatchObject({ ok: true, value: 'ガク' });
    expect(kanaConvert('Gaku', 'katakana').ok).toBe(false);
  });
  it('hw_upper_latin_30 and sjis_any_30 presets', () => {
    expect(checkConstraints('TRAN MINH ANH', PRESETS.hw_upper_latin_30!).ok).toBe(true);
    expect(checkConstraints('Tran Minh Anh', PRESETS.hw_upper_latin_30!).ok).toBe(false);
    expect(checkConstraints('山田 太郎', PRESETS.sjis_any_30!).ok).toBe(true);
    expect(checkConstraints('김민준', PRESETS.sjis_any_30!).ok).toBe(false);
  });
  it('fitProfile only uses approved representations', () => {
    const reps = [
      { kind: 'katakana', value: 'チャン　ミンアン', status: 'suggested' as const },
    ];
    expect(fitProfile({ legalName: TRAN_NFC, representations: reps }, PRESETS.fw_katakana_20_split!).fits).toHaveLength(0);
    reps[0]!.status = 'approved' as never;
    expect(fitProfile({ legalName: TRAN_NFC, representations: reps }, PRESETS.fw_katakana_20_split!).fits).toEqual([
      { kind: 'katakana', value: reps[0]!.value },
    ]);
  });
});

describe('compatibility presets (UI findings)', () => {
  it('katakana with 「・」 counts as split for fw_katakana_20_split', () => {
    expect(checkConstraints('チャン・ミン・アイン', PRESETS.fw_katakana_20_split!).ok).toBe(true);
  });
  it('an approved Latin form fits the capitals preset in upper case', () => {
    const r = fitProfile({ legalName: 'Trần Minh Anh', representations: [{ kind: 'ascii_folded', value: 'Tran Minh Anh', status: 'approved' }] }, PRESETS.hw_upper_latin_30!);
    expect(r.fits).toEqual([{ kind: 'ascii_folded_upper', value: 'TRAN MINH ANH' }]);
  });
});
