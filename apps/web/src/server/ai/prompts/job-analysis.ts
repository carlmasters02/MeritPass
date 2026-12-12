import { JobAnalysisInput, JobAnalysisOutput } from '@meritpass/contracts';
import { SAFETY_PREAMBLE, untrustedBlock } from './delimiters';
import { BANNED_RATIONALE, detectFairRecruitment, detectLanguageGates, sentenceAround } from './detectors';
import { findSpan, hasJapanese, toStrictJsonSchema } from './schema';
import type { PromptModule, RuleViolation } from './types';

// §22.4 job analysis v1.0.0.
const SYSTEM = `${SAFETY_PREAMBLE}

Task rules:
1. Requirements reflect the employer's needs; your role is to structure and explain, not to decide.
2. Never state or imply that a requirement is unnecessary, should be removed, or is discriminatory. When a requirement may be broader than the duties support, set reviewSuggested=true, explain which duties it relates to, suggest how the underlying ability could be assessed, and what to ask the employer.
3. Language requirements can be legitimate (safety instructions, customer communication, regulatory documents, team working language). Classify a language requirement "essential" with no review flag when the duties show such a need.
4. Separate the ability (for example "understand written technical instructions in Japanese") from the proxy (for example "JLPT N2 certificate").
5. Every requirement must quote the job description verbatim in originalText; every duty must quote it verbatim in sourceQuote. Copy the exact characters.
6. Every competency must cite the duties (supportingDutyIds) and requirements (derivedFromRequirementIds) it comes from, using ids you defined (d1, d2, … and r1, r2, …).
7. Write en and ja versions with the same meaning. ja text must be natural Japanese.
8. Use flag "language_certificate_gate" when a specific certificate level (JLPT, BJT, TOEIC score) is used as a gate, and then set reviewSuggested=true and provide suggestedAssessmentMethod.
9. Produce 2–8 competencies that are observable and assessable through work-sample tasks. Keep technical and language abilities as separate competencies. requiredLanguage is only for language or communication competencies.`;

export const jobAnalysisModule: PromptModule<JobAnalysisInput, JobAnalysisOutput> = {
  id: 'job_analysis',
  version: '1.0.0',
  modelEnv: 'AI_MODEL_ANALYSIS',
  temperature: 0.2,
  seed: 7,
  maxOutputTokens: 12000,
  timeoutMs: 120_000,
  schemaName: 'job_analysis_v1',
  inputSchema: JobAnalysisInput,
  outputSchema: JobAnalysisOutput,
  jsonSchema: () => toStrictJsonSchema(JobAnalysisOutput),
  build(input, exemplars) {
    const jd = untrustedBlock('job_description', input.descriptionRedacted);
    // Exemplars are reviewed requirement-classification examples (dataset exemplars-requirement_classification).
    const ex = exemplars.length
      ? `Reviewed examples of how single requirements are classified (labeling reference only; do not copy their content):\n${exemplars
          .map((e, i) => { const p = e.payload as { prompt?: string; completion?: string }; return `Example ${i + 1}:\n${p.prompt ?? ''}\nAnswer: ${p.completion ?? ''}`; })
          .join('\n\n')}\n\n`
      : '';
    const user = [
      'Analyze the job description below into duties, requirements and competencies following the task rules.',
      ex,
      `Job title: ${input.title.replace(/[<>]/g, '')}`,
      `Employment type: ${input.employmentType}`,
      `Role family: ${input.roleFamily}`,
      `Detected description language: ${input.descriptionLang}`,
      input.conditionsText ? untrustedBlock('working_conditions', input.conditionsText).text : '',
      `The job description is inside <${jd.tag}>.`,
      jd.text,
    ].filter(Boolean).join('\n');
    return { system: SYSTEM, user };
  },
  ruleChecks(input, out) {
    const v: RuleViolation[] = [];
    const jd = input.descriptionRedacted;
    out.duties.forEach((d, i) => {
      if (!findSpan(jd, d.sourceQuote)) v.push({ rule: 'ANL-R1', path: `duties[${i}].sourceQuote`, message: 'must be a verbatim quote from the job description', soft: true });
    });
    out.requirements.forEach((r, i) => {
      if (!findSpan(jd, r.originalText)) v.push({ rule: 'ANL-R1', path: `requirements[${i}].originalText`, message: 'must be a verbatim quote from the job description', soft: true });
      if (BANNED_RATIONALE.test(r.rationale.en) || BANNED_RATIONALE.test(r.rationale.ja)) {
        v.push({ rule: 'ANL-R3', path: `requirements[${i}].rationale`, message: 'do not say a requirement is unnecessary, should be removed or is discriminatory', soft: true });
      }
      if ((r.flags.includes('language_certificate_gate') || r.flags.includes('duty_mismatch'))
          && (!r.reviewSuggested || r.supportingDutyIds.length === 0 || !r.suggestedAssessmentMethod)) {
        v.push({ rule: 'ANL-R4', path: `requirements[${i}]`, message: 'flagged requirement needs reviewSuggested=true, supportingDutyIds and suggestedAssessmentMethod' });
      }
      if (!hasJapanese(r.rationale.ja)) v.push({ rule: 'ANL-R7', path: `requirements[${i}].rationale.ja`, message: 'ja must be Japanese' });
    });
    const dutyIds = new Set(out.duties.map((d) => d.id));
    const reqIds = new Set(out.requirements.map((r) => r.id));
    out.requirements.forEach((r, i) => r.supportingDutyIds.forEach((d) => {
      if (!dutyIds.has(d)) v.push({ rule: 'ANL-R6', path: `requirements[${i}].supportingDutyIds`, message: `unknown duty id ${d}` });
    }));
    const keys = new Set<string>();
    out.competencies.forEach((c, i) => {
      if (keys.has(c.key)) v.push({ rule: 'ANL-R6', path: `competencies[${i}].key`, message: 'duplicate key' });
      keys.add(c.key);
      c.derivedFromRequirementIds.forEach((r) => { if (!reqIds.has(r)) v.push({ rule: 'ANL-R6', path: `competencies[${i}]`, message: `unknown requirement id ${r}` }); });
      c.supportingDutyIds.forEach((d) => { if (!dutyIds.has(d)) v.push({ rule: 'ANL-R6', path: `competencies[${i}]`, message: `unknown duty id ${d}` }); });
      if (!hasJapanese(c.description.ja)) v.push({ rule: 'ANL-R7', path: `competencies[${i}].description.ja`, message: 'ja must be Japanese' });
    });
    if (!hasJapanese(out.summary.ja)) v.push({ rule: 'ANL-R7', path: 'summary.ja', message: 'ja must be Japanese' });
    // ANL-R2: detector hits must be covered by a requirement.
    const missed = detectLanguageGates(jd).filter((h) => !coveredBy(jd, out.requirements, h.start, h.end));
    if (missed.length) {
      v.push({ rule: 'ANL-R2', message: `add requirements for these job-description passages: ${missed.map((m) => JSON.stringify(sentenceAround(jd, m.start, m.end))).join('; ')}`, soft: true });
    }
    return v;
  },
};

function coveredBy(jd: string, reqs: { originalText: string }[], start: number, end: number) {
  return reqs.some((r) => {
    const s = jd.indexOf(r.originalText.trim());
    return s >= 0 && s < end && s + r.originalText.trim().length > start;
  });
}

export function detectLanguage(text: string): 'en' | 'ja' | 'mixed' | 'other' {
  const letters = text.replace(/[\s\d\p{P}\p{S}]/gu, '');
  if (!letters.length) return 'other';
  const ja = (letters.match(/[぀-ヿ一-鿿ｦ-ﾟ]/g) ?? []).length / letters.length;
  const latin = (letters.match(/[A-Za-z]/g) ?? []).length / letters.length;
  if (ja > 0.6) return 'ja';
  if (latin > 0.8) return 'en';
  if (ja > 0.1 && latin > 0.1) return 'mixed';
  return 'other';
}

const NEUTRAL_RATIONALE = {
  en: 'This requirement was identified in the job description. Please review how it relates to the listed duties.',
  ja: 'この要件は求人票から抽出されました。記載された業務との関係をご確認ください。',
};

/**
 * Maps a validated analysis to store_analysis() rows and applies the deterministic fallbacks:
 * ANL-R1 (span null + low confidence), ANL-R2 (system requirement from detector), ANL-R3 (neutral rationale),
 * ANL-R5 (fair-recruitment flag by code), ANL-R8 (drop requiredLanguage), and review → flag normalization.
 */
export function mapAnalysis(input: JobAnalysisInput, out: JobAnalysisOutput) {
  const jd = input.descriptionRedacted;
  const fair = detectFairRecruitment(jd);
  const requirements = out.requirements.map((r) => {
    const text = r.originalText.trim();
    const s = jd.indexOf(text);
    const flags = new Set(r.flags);
    let confidence = r.confidence;
    if (s < 0 && !findSpan(jd, text)) confidence = 'low';
    let rationale = r.rationale;
    if (BANNED_RATIONALE.test(rationale.en) || BANNED_RATIONALE.test(rationale.ja)) { rationale = NEUTRAL_RATIONALE; confidence = 'low'; }
    if (s >= 0 && fair.some((h) => h.start < s + text.length && h.end > s)) flags.add('potential_fair_recruitment_risk');
    // ANL-R2 guarantee: a detected language barrier inside this requirement is always flagged for review, even if the
    // AI classified it as an ordinary requirement (code, not AI, decides that barriers are surfaced).
    let category = r.category;
    const gates = s >= 0 ? detectLanguageGates(jd).filter((h) => h.start < s + text.length && h.end > s) : [];
    for (const g of gates) {
      flags.add(g.label === 'japanese_only_application' ? 'possible_proxy_requirement' : g.label === 'native_japanese' ? 'native_level_language' : 'language_certificate_gate');
      flags.add('needs_clarification');
      category = 'language';
    }
    if (r.reviewSuggested && ![...flags].some((f) => f !== 'vague_requirement')) flags.add('needs_clarification');
    return {
      id: r.id, originalText: text.slice(0, 1000), spanStart: s >= 0 ? s : null, spanEnd: s >= 0 ? s + text.length : null,
      category, classification: gates.length && r.classification === 'essential' ? 'unclear' as const : r.classification, flags: [...flags].slice(0, 9), rationale, confidence,
      suggestedAssessmentMethod: r.suggestedAssessmentMethod, clarificationQuestion: r.clarificationQuestion, origin: 'ai',
    };
  });
  // ANL-R2 fallback: detector hits not covered after repair become system rows (classification unclear).
  let n = requirements.length;
  const covered = (st: number, en: number) => requirements.some((r) => r.spanStart !== null && r.spanStart < en && (r.spanEnd ?? 0) > st);
  for (const h of [...detectLanguageGates(jd), ...fair]) {
    if (covered(h.start, h.end)) continue;
    const sentence = sentenceAround(jd, h.start, h.end);
    const st = jd.indexOf(sentence);
    n += 1;
    requirements.push({
      id: `r${n}`, originalText: sentence, spanStart: st >= 0 ? st : null, spanEnd: st >= 0 ? st + sentence.length : null,
      category: h.kind === 'language_gate' ? 'language' : 'other', classification: 'unclear',
      flags: h.kind !== 'language_gate' ? ['potential_fair_recruitment_risk']
        : h.label === 'japanese_only_application' ? ['possible_proxy_requirement', 'needs_clarification'] : ['language_certificate_gate', 'needs_clarification'],
      rationale: {
        en: 'Added by meritPass rules: this passage was detected in the job description and needs an employer decision.',
        ja: 'meritPassのルールにより追加：この記載が求人票で検出されたため、採用担当者の判断が必要です。',
      },
      confidence: 'low', suggestedAssessmentMethod: null, clarificationQuestion: null, origin: 'system',
    });
  }
  const competencies = out.competencies.map((c) => ({
    ...c,
    requiredLanguage: c.type === 'language' || c.type === 'communication' ? c.requiredLanguage : null,
  }));
  return { summary: { summary: out.summary, duties: out.duties }, requirements, competencies };
}
