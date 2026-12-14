import { z } from 'zod';
import { LocalizedText, SafeText } from './common';
import { ApplicationStatus, ConsentKind, ItemType, ReqDecision } from './enums';

const Stamp = z.string().min(10).max(40);

// ===== Requirement review (API 13–14, §22.6) =====
export const RequirementSetEdit = z.object({
  expectedUpdatedAt: Stamp.optional(),
  requirements: z.array(z.object({
    id: z.uuid(),
    decision: ReqDecision,
    note: SafeText(500).optional(),
  }).strict()).max(60),
  competencies: z.array(z.object({
    id: z.uuid(),
    isEssential: z.boolean().optional(),
    weight: z.number().int().min(1).max(5).optional(),
  }).strict()).max(20).default([]),
}).strict();
export type RequirementSetEdit = z.infer<typeof RequirementSetEdit>;

export const ApproveSetInput = z.object({ expectedUpdatedAt: Stamp.optional() }).strict();

// ===== Assessment editor (API 16–23, reduced editor in HCT) =====
export const GenerateDraftInput = z.object({
  targetMinutes: z.number().int().min(20).max(60).optional(),
  mode: z.enum(['ai', 'template']).default('ai'), // D-20261212-8: live generation default; template = labeled fallback
}).strict();
export const UseTemplateInput = z.object({}).strict();

export const UpdateVersionInput = z.object({
  timeLimitMinutes: z.number().int().min(10).max(120).optional(),
  instructions: LocalizedText.optional(),
  permittedResources: LocalizedText.optional(),
  languageAccommodations: LocalizedText.optional(),
  aiToolsPolicy: z.enum(['allowed', 'not_allowed']).optional(),
}).strict();

/** D-20261214-2: starting an assessment requires the candidate's honesty pledge. */
export const StartAttemptInput = z.object({ pledge: z.literal(true) }).strict();

const LText = (max: number) =>
  z.object({ en: SafeText(max).optional(), ja: SafeText(max).optional() }).strict()
    .refine((v) => !!(v.en?.trim() || v.ja?.trim()), { message: 'at_least_one_locale' });

export const ItemEdit = z.object({
  prompt: LText(2000),
  type: ItemType,
  options: z.array(z.object({ id: z.string().regex(/^[a-f]$/), text: LText(400) }).strict()).max(6).nullable(),
  correctOptionIds: z.array(z.string().regex(/^[a-f]$/)).max(6).nullable(),
  rubric: z.array(z.object({
    id: z.uuid().optional(),
    key: z.string().regex(/^[a-z0-9_]{2,48}$/),
    description: LText(400),
    levels: z.array(z.object({ score: z.number().int().min(0).max(3), descriptor: LText(400) }).strict()).length(4),
  }).strict()).max(3).nullable(),
  maxChars: z.number().int().min(50).max(2500).nullable(),
  points: z.number().int().min(1).max(10).optional(),
}).strict();
export type ItemEdit = z.infer<typeof ItemEdit>;

export const SectionEdit = z.object({ title: LText(200).optional(), stimulus: LText(4000).nullable().optional() }).strict();

export const PublishInput = z.object({ expectedUpdatedAt: Stamp.optional() }).strict();

// ===== Applications (API 27–37) =====
export const StartApplicationInput = z.object({ code: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/) }).strict();
export const UpdateApplicationInput = z.object({ motivation: SafeText(1000).optional() }).strict();
export const ConsentsInput = z.object({
  kinds: z.array(ConsentKind).min(1).max(4),
  policyVersion: z.string().regex(/^[a-z0-9.-]{1,40}$/),
}).strict();
export const WithdrawInput = z.object({ note: SafeText(1000).optional() }).strict();
export const ReviewRequestInput = z.object({ reason: SafeText(1000).pipe(z.string().trim().min(10)) }).strict();

export const ResponseInput = z.object({
  revision: z.number().int().min(0),
  selectedOptionIds: z.array(z.string().max(8)).max(8).optional(),
  textValue: z.string().max(2500).optional(),
}).strict().refine((v) => v.selectedOptionIds !== undefined || v.textValue !== undefined, { message: 'empty_response' });
export type ResponseInput = z.infer<typeof ResponseInput>;

// ===== Employer review (API 40–43, 53–56) =====
export const StatusChangeInput = z.object({
  to: ApplicationStatus,
  note: SafeText(1000).optional(),
  expectedUpdatedAt: Stamp.optional(),
}).strict();
export const AccommodationInput = z.object({ pct: z.union([z.literal(0), z.literal(25), z.literal(50)]) }).strict();
export const OverrideInput = z.object({
  criterionScoreId: z.uuid(),
  score: z.number().min(0).max(10),
  reason: SafeText(1000).pipe(z.string().trim().min(10)),
}).strict();
export const ConfirmCriterionInput = z.object({
  reasonCode: z.enum(['evidence_supports_level', 'flag_not_material', 'other']),
  note: SafeText(500).optional(),
}).strict().refine((v) => v.reasonCode !== 'other' || (v.note?.trim().length ?? 0) >= 10, {
  message: 'note_required', path: ['note'],
});
export const CompetencyReviewInput = z.object({
  outcome: z.enum(['consistent_with_evidence', 'adjusted', 'evidence_insufficient']),
  note: SafeText(1000).optional(),
}).strict().refine((v) => v.outcome !== 'evidence_insufficient' || (v.note?.trim().length ?? 0) >= 10, {
  message: 'note_required', path: ['note'],
});
export const CompleteReviewInput = z.object({
  attested: z.literal(true),
  summary: SafeText(1000).optional(),
  expectedUpdatedAt: Stamp.optional(),
}).strict();
export const ResolveReviewRequestInput = z.object({ note: SafeText(1000).pipe(z.string().trim().min(1)) }).strict();

// ===== Admin =====
export const DemoResetInput = z.object({ confirm: z.literal('RESET DEMO') }).strict();
