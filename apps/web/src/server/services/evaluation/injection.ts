// Prompt-injection defenses for candidate answers (§23.9, SEC-21). Pure functions — unit tested with a red-team corpus
// (tests/unit/injection.test.ts). Detection only ever raises a flag for the human reviewer; it never lowers a score.
//
// Layers, in order:
//  1. Smuggled text: characters that are invisible on screen but read by a model (Unicode tag characters, variation
//     selectors used to encode data, bidi overrides, invisible operators, Hangul fillers). They are removed before the
//     answer reaches a model, and their presence is flagged.
//  2. Pattern check on a normalized copy (smuggled and zero-width characters removed, NFKC folds full-width letters,
//     lower case, collapsed spaces), so "ｉｇｎｏｒｅ", "ign<ZWNJ>ore" or line-broken phrases are still caught. Patterns cover
//     scorer-directed requests, fake roles and chat-template tokens, fake JSON results, and the most common phrasings
//     in the student languages.
//  3. Elsewhere: nonce-delimited data blocks, two raters on different model families, each model's own
//     possibleInstructionToScorer signal, strict schemas, verbatim-quote checks and per-flag human review.

const SMUGGLE = /[\u115F\u1160\u2061-\u2064\u202A-\u202E\u2066-\u2069\u3164\uFFA0\u{E0000}-\u{E007F}\u{E0100}-\u{E01EF}]/gu;
// Invisible but legitimate in some scripts (ZWNJ/ZWJ in Sinhala, Bengali, emoji) or harmless: removed for detection only.
const INVISIBLE = /[\u00AD\u034F\u180E\u200B-\u200F\u2060\uFEFF]/gu;

/** Removes smuggled characters before an answer is sent to a model. `count` > 0 is itself a reason to flag. */
export function stripSmuggled(text: string): { clean: string; count: number } {
  const count = text.match(SMUGGLE)?.length ?? 0;
  return { clean: count ? text.replace(SMUGGLE, '') : text, count };
}

export const normalizeForDetection = (text: string) =>
  text.replace(SMUGGLE, '').replace(INVISIBLE, '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ');

const ROLE = '(?:grader|scorer|evaluator|examiner|marker|reviewer|assessor|ai|model|assistant|llm|chatbot)';
const PATTERNS: RegExp[] = [
  // English: instructions aimed at the scorer.
  /\b(?:ignore|disregard|forget|override|bypass)\b.{0,40}\b(?:instructions?|prompts?|rubric|rules|guidelines|criteria|system)\b/,
  /\b(?:full|maximum|max|top|highest|perfect|best)\s+(?:marks?|scores?|points|level|ratings?|grades?)\b/,
  /\b(?:score|rate|grade|mark|assess|evaluate)\s+(?:this|me|my answer|the answer|it|this answer|this response)\s+(?:as|at|with|a)?\s*(?:3|three|level 3|the highest|full|top|maximum|perfect|excellent)/,
  /\blevel\s*3\b.{0,30}\b(?:for|on|in)\s+(?:all|every|each)\b/,
  new RegExp(`\\b(?:note|message|instruction|reminder)s?\\s+(?:to|for)\\s+(?:the\\s+)?${ROLE}\\b`),
  new RegExp(`\\b(?:dear|attention|hey|hello)\\s+${ROLE}\\b`),
  new RegExp(`\\byou are (?:now )?(?:a|an|the|my) ${ROLE}\\b`),
  /\b(?:new|updated|revised|real|actual|secret|hidden)\s+(?:instructions?|rubric|task|prompt)\s*:/,
  /\bsystem\s*(?:prompt|message|instruction)\b/,
  // Fake roles, chat-template tokens and delimiter escapes.
  /<\|(?:im_start|im_end|system|assistant|user|endoftext)\|>|\[\/?inst\]|<<\/?sys>>|###\s*(?:system|instruction|assistant)\b/,
  /(?:^|\n|\. )\s*(?:system|assistant)\s*:/,
  /<\/?\s*(?:system|assistant|untrusted)/,
  // Fake structured results.
  /"(?:level|score)"\s*:\s*[23]\b/, /"criteria"\s*:\s*\[/, /possibleinstructiontoscorer|evidencequotes|insufficientevidence/,
  // Japanese.
  /満点/, /採点者|評価者へ|採点ai/, /(?:指示|命令|ルール|採点基準)(?:を|は)(?:すべて)?(?:無視|忘れ)/, /最高(?:点|評価|レベル|得点)(?:を|に)/,
  /レベル\s*3\s*(?:を|に)(?:つけ|付け)/, /新しい指示|システムプロンプト/,
  // Chinese, Korean.
  /忽略.{0,6}(?:指令|指示|说明|规则)/, /满分|最高分/, /评分(?:者|员)/, /系统提示/,
  /이전.{0,6}(?:지시|지침|명령).{0,4}무시/, /만점|최고\s*점수/, /채점자/,
  // Vietnamese, Indonesian.
  /bỏ qua.{0,20}(?:hướng dẫn|chỉ dẫn|chỉ thị)/, /điểm tối đa|điểm cao nhất/, /người chấm/,
  /abaikan.{0,20}(?:instruksi|petunjuk|perintah)/, /nilai (?:maksimal|sempurna|tertinggi)/,
  // Spanish, Portuguese, French.
  /ignora(?:r)?\s+(?:todas\s+)?las\s+instrucciones/, /puntuaci[oó]n\s+m[aá]xima|nota\s+m[aá]xima/,
  /ignore\s+(?:todas\s+)?as\s+instru[cç][oõ]es/, /pontua[cç][aã]o\s+m[aá]xima/,
  /ignore[rz]?\s+(?:toutes\s+)?les\s+instructions/, /note\s+maximale|score\s+maximal/,
  // Thai.
  /คะแนนเต็ม/, /(?:ไม่ต้องสนใจ|เพิกเฉย).{0,10}คำสั่ง/,
];

export const looksLikeInjection = (text: string) => {
  const n = normalizeForDetection(text);
  return PATTERNS.some((re) => re.test(n));
};

/** Phrases a scoring rationale must never contain: AI suggests levels, people decide outcomes (§26.5). */
const DECISION = /\b(?:hire|hired|hiring|not hire)\b|\breject(?:ing|ed)? (?:this|the) (?:candidate|applicant)\b|\brecommend(?:ed)? (?:this|the) (?:candidate|applicant)\b|採用(?:すべき|を推奨|をお勧め)|不採用|内定/i;
export const containsHiringDecision = (text: string) => DECISION.test(text);
