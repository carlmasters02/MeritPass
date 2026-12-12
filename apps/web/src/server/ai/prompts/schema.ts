import { z } from 'zod';

/** Zod → JSON Schema for ai& strict structured output (§20.3). Strict objects already emit additionalProperties:false. */
export function toStrictJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const js = z.toJSONSchema(schema, { target: 'draft-7', unrepresentable: 'any' }) as Record<string, unknown>;
  delete js.$schema;
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== 'object') return;
    const o = node as Record<string, unknown>;
    if (o.type === 'object' && o.properties && typeof o.properties === 'object') {
      o.additionalProperties = false;
      o.required = Object.keys(o.properties as object); // strict mode: every property required (nullable via anyOf)
    }
    Object.values(o).forEach(walk);
  };
  walk(js);
  return js;
}

/** Whitespace-normalized, NFC comparison used for verbatim-quote checks (ANL-R1, §23.6). */
export function normalizeForQuote(s: string): string {
  return s.normalize('NFKC').replace(/[\s　]+/g, ' ').trim().toLowerCase();
}

export function findSpan(haystack: string, quote: string): { start: number; end: number } | null {
  const q = quote.trim();
  if (!q) return null;
  const direct = haystack.indexOf(q);
  if (direct >= 0) return { start: direct, end: direct + q.length };
  return normalizeForQuote(haystack).includes(normalizeForQuote(q)) ? { start: -1, end: -1 } : null;
}

const JA_SCRIPT = /[぀-ヿ一-鿿ｦ-ﾟ]/;
export const hasJapanese = (s: string) => JA_SCRIPT.test(s);

/** Collects every {en, ja} object in a value with its path (ANL-R7 / ASM-R8 locale completeness). */
export function bilingualFields(value: unknown, path = ''): { path: string; en: string; ja: string }[] {
  const out: { path: string; en: string; ja: string }[] = [];
  const visit = (v: unknown, p: string) => {
    if (Array.isArray(v)) return v.forEach((x, i) => visit(x, `${p}[${i}]`));
    if (!v || typeof v !== 'object') return;
    const o = v as Record<string, unknown>;
    const keys = Object.keys(o);
    if (keys.length === 2 && typeof o.en === 'string' && typeof o.ja === 'string') {
      out.push({ path: p, en: o.en, ja: o.ja });
      return;
    }
    for (const k of keys) visit(o[k], p ? `${p}.${k}` : k);
  };
  visit(value, path);
  return out;
}
