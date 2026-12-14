import { z } from 'zod';
import { CompetencyType, ReqCategory, ReqClassification, RoleFamily, EmploymentType, ItemType } from './enums';

/** Bilingual AI text: both locales required and non-empty (§22.3, ANL-R7). */
export const AiText = (max: number) => z.object({ en: z.string().min(1).max(max), ja: z.string().min(1).max(max) }).strict();

// ===== §22 Job analysis =====
export const FlagCode = z.enum([
  'language_certificate_gate', 'native_level_language', 'duty_mismatch', 'possible_proxy_requirement',
  'vague_requirement', 'needs_clarification', 'safety_critical', 'regulatory', 'potential_fair_recruitment_risk',
]);
export type FlagCode = z.infer<typeof FlagCode>;

export const JobAnalysisInput = z.object({
  opportunityId: z.uuid(),
  title: z.string().max(160),
  employmentType: EmploymentType,
  roleFamily: RoleFamily,
  descriptionRedacted: z.string().max(20000),
  descriptionLang: z.enum(['en', 'ja', 'mixed', 'other']),
  conditionsText: z.string().max(2000).optional(),
});
export type JobAnalysisInput = z.infer<typeof JobAnalysisInput>;

export const JobAnalysisOutput = z.object({
  summary: AiText(600),
  duties: z.array(z.object({
    id: z.string().regex(/^d\d{1,2}$/),
    text: AiText(300),
    sourceQuote: z.string().max(400),
    communicationContext: z.enum(['none', 'internal_written', 'internal_spoken', 'external_written', 'external_spoken', 'safety_instructions']),
  }).strict()).min(1).max(30),
  requirements: z.array(z.object({
    id: z.string().regex(/^r\d{1,2}$/),
    originalText: z.string().max(1000),
    category: ReqCategory,
    classification: ReqClassification,
    flags: z.array(FlagCode).max(5),
    reviewSuggested: z.boolean(),
    supportingDutyIds: z.array(z.string()).max(10),
    rationale: AiText(700),
    suggestedAssessmentMethod: AiText(400).nullable(),
    clarificationQuestion: AiText(300).nullable(),
    confidence: z.enum(['high', 'medium', 'low']),
  }).strict()).min(1).max(40),
  competencies: z.array(z.object({
    key: z.string().regex(/^[a-z0-9_]{2,48}$/),
    name: AiText(80),
    type: CompetencyType,
    description: AiText(400),
    indicators: z.array(AiText(200)).min(1).max(5),
    suggestedEssential: z.boolean(),
    suggestedWeight: z.number().int().min(1).max(5),
    requiredLanguage: z.enum(['ja', 'en']).nullable(),
    derivedFromRequirementIds: z.array(z.string()).min(1),
    supportingDutyIds: z.array(z.string()).min(1),
  }).strict()).min(2).max(12),
}).strict();
export type JobAnalysisOutput = z.infer<typeof JobAnalysisOutput>;

// ===== §23.4 Assessment generation =====
const RubricLevel = z.object({ score: z.number().int().min(0).max(3), descriptor: AiText(400) }).strict();
export const AssessmentDraftOutput = z.object({
  estimatedMinutes: z.number().int().min(10).max(90),
  instructions: AiText(2000),
  permittedResources: AiText(1000),
  languageAccommodations: AiText(1000),
  sections: z.array(z.object({
    tempId: z.string().regex(/^s\d{1,2}$/),
    title: AiText(200),
    stimulusKind: z.enum(['none', 'log', 'email', 'document', 'chat', 'table']),
    stimulus: AiText(4000).nullable(),
    items: z.array(z.object({
      tempId: z.string().regex(/^i\d{1,2}$/),
      competencyKey: z.string(),
      type: ItemType,
      prompt: AiText(2000),
      options: z.array(z.object({ id: z.string().regex(/^[a-f]$/), text: AiText(400) }).strict()).nullable(),
      correctOptionIds: z.array(z.string().regex(/^[a-f]$/)).nullable(),
      keyExplanation: AiText(800).nullable(),
      responseLanguagePolicy: z.enum(['any', 'required:ja', 'required:en']),
      maxChars: z.number().int().min(50).max(2500).nullable(),
      estimatedMinutes: z.number().int().min(1).max(20),
      rubric: z.array(z.object({
        key: z.string().regex(/^[a-z0-9_]{2,48}$/),
        description: AiText(400),
        levels: z.array(RubricLevel).length(4),
      }).strict()).max(3).nullable(),
    }).strict()).min(1).max(6),
  }).strict()).min(1).max(6),
}).strict();
export type AssessmentDraftOutput = z.infer<typeof AssessmentDraftOutput>;

// ===== §23.6 Response evaluation =====
export const ResponseEvaluationOutput = z.object({
  criteria: z.array(z.object({
    key: z.string(),
    level: z.number().int().min(0).max(3),
    evidenceQuotes: z.array(z.string().min(3).max(300)).max(3),
    rationale: AiText(500),
    insufficientEvidence: z.boolean(),
  }).strict()),
  observedResponseLanguage: z.enum(['en', 'ja', 'vi', 'other', 'mixed']),
  possibleInstructionToScorer: z.boolean(),
}).strict();
export type ResponseEvaluationOutput = z.infer<typeof ResponseEvaluationOutput>;

// ===== Interview follow-up questions (D-20261214-2) =====
// Each question is anchored to a verbatim quote from one of the candidate's answers, so the employer can check in
// person that the candidate understands what they wrote. Suggestions only; the employer decides what to ask.
export const InterviewGuideOutput = z.object({
  questions: z.array(z.object({
    itemIndex: z.number().int().min(0).max(49),
    quote: z.string().min(3).max(200),
    question: AiText(300),
    lookFor: AiText(300),
  }).strict()).min(1).max(8),
}).strict();
export type InterviewGuideOutput = z.infer<typeof InterviewGuideOutput>;

// ===== §24 Katakana suggestion =====
export const KatakanaSuggestionOutput = z.object({
  suggestions: z.array(z.object({
    katakana: z.string().min(1).max(40),
    note: AiText(200),
  }).strict()).min(1).max(3),
}).strict();
export type KatakanaSuggestionOutput = z.infer<typeof KatakanaSuggestionOutput>;

export const ReviewReason = z.enum([
  'scorer_disagreement', 'quote_unverified', 'possible_injection', 'language_policy_mismatch', 'ai_unavailable',
  'blank_responses', 'override_present', 'student_review_request',
]);
export type ReviewReason = z.infer<typeof ReviewReason>;
