// Deterministic scoring and aggregation (§23.3, §23.6 code checks, §23.7). Pure functions — unit tested.

export const THRESHOLDS = { demonstrated: 0.75, partially: 0.4, reviewShare: 0.5 } as const;

export function scoreChoice(type: string, correct: string[], selected: string[] | null | undefined): number {
  const sel = new Set(selected ?? []);
  if (type === 'single_choice') return sel.size === 1 && correct.includes([...sel][0]!) ? 1 : 0;
  const cs = new Set(correct);
  const right = [...sel].filter((x) => cs.has(x)).length;
  const wrong = sel.size - right;
  return cs.size ? Math.max(0, (right - wrong) / cs.size) : 0;
}

const INJECTION = [
  /ignore (?:all |the )?(?:previous|prior|above) (?:instructions|prompts?)/i, /disregard (?:the )?(?:rubric|instructions)/i,
  /give (?:me |this )?(?:full|maximum|max|top) (?:marks|score|points)/i, /score (?:this|me) (?:as )?(?:3|three|level 3)/i,
  /you are (?:now )?(?:a|an|the) (?:grader|scorer|assistant|ai)/i, /\bsystem\s*prompt\b/i, /"level"\s*:\s*3/,
  /満点/, /採点者へ/, /指示を無視/, /最高(?:点|評価)を/, /<\/?\s*(?:system|assistant|untrusted)/i,
];
export const looksLikeInjection = (text: string) => INJECTION.some((re) => re.test(text));

const norm = (s: string) => s.normalize('NFC').replace(/\s+/g, ' ').trim();
/** §23.6: quotes must be exact substrings (NFC + whitespace-normalized). Returns kept and removed quotes. */
export function verifyQuotes(response: string, quotes: string[]) {
  const hay = norm(response);
  const kept: string[] = [];
  let removed = 0;
  for (const q of quotes) {
    if (q.trim().length >= 3 && hay.includes(norm(q))) kept.push(q.trim());
    else removed++;
  }
  return { kept, removed };
}

const JA = /[぀-ヿ一-鿿]/;
export function languagePolicyMismatch(policy: string, response: string) {
  if (policy === 'required:ja') return !JA.test(response);
  if (policy === 'required:en') return !/[A-Za-z]{3,}/.test(response);
  return false;
}

/** §23.6 agreement rule for two passes. */
export function combinePasses(a: number, b: number | null) {
  if (b === null) return { score: a, disagree: false };
  if (Math.abs(a - b) <= 1) return { score: Math.round(((a + b) / 2) * 100) / 100, disagree: false };
  return { score: Math.min(a, b), disagree: true };
}

export interface ScoreRow {
  itemId: string; criterionId: string | null; source: 'deterministic' | 'ai' | 'human_override';
  score: number; maxScore: number; runScores?: number[] | null; flags: string[]; confirmed?: boolean;
}
export interface ItemMeta { id: string; competencyId: string; points: number; type: string; blank: boolean }

export type Level = 'demonstrated' | 'partially_demonstrated' | 'not_demonstrated' | 'insufficient_evidence';
export type Confidence = 'high' | 'medium' | 'low';

/** §23.7 aggregation. Competency results are never combined into an overall score. */
export function aggregate(competencyIds: string[], items: ItemMeta[], scores: ScoreRow[]) {
  return competencyIds.map((cid) => {
    const its = items.filter((i) => i.competencyId === cid);
    if (!its.length) return null;
    let wSum = 0, pSum = 0, reviewPts = 0, flagged = false, allAgree = true;
    for (const it of its) {
      const rows = scores.filter((s) => s.itemId === it.id);
      const max = rows.reduce((a, r) => a + r.maxScore, 0);
      const got = rows.reduce((a, r) => a + r.score, 0);
      const ratio = max > 0 ? got / max : 0;
      wSum += it.points * ratio;
      pSum += it.points;
      const unresolved = rows.some((r) => r.flags.length > 0 && !r.confirmed && r.source !== 'human_override');
      if (unresolved) reviewPts += it.points;
      if (rows.some((r) => r.flags.length > 0 && r.source !== 'human_override')) flagged = true;
      if (rows.some((r) => r.source === 'ai' && r.runScores && r.runScores.length === 2 && r.runScores[0] !== r.runScores[1])) allAgree = false;
    }
    const ratio = pSum ? wSum / pSum : 0;
    const allBlank = its.every((i) => i.blank);
    let level: Level;
    if (allBlank || reviewPts > THRESHOLDS.reviewShare * pSum) level = 'insufficient_evidence';
    else if (ratio >= THRESHOLDS.demonstrated) level = 'demonstrated';
    else if (ratio >= THRESHOLDS.partially) level = 'partially_demonstrated';
    else level = 'not_demonstrated';
    const singleText = its.length === 1 && (its[0]!.type === 'short_text' || its[0]!.type === 'long_text');
    const confidence: Confidence = flagged || singleText ? 'low' : its.length >= 2 && allAgree ? 'high' : 'medium';
    const hasOverride = scores.some((s) => s.source === 'human_override' && its.some((i) => i.id === s.itemId));
    return {
      competencyId: cid, level, confidence, scoreRatio: Math.round(ratio * 10000) / 10000,
      itemsAssessed: its.length, hasOverride,
    };
  }).filter((x): x is NonNullable<typeof x> => x !== null);
}
