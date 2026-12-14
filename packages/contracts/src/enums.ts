import { z } from 'zod';

// Mirrors §16.3 Postgres enums exactly. A DB test asserts they stay in sync.
export const AccountType = z.enum(['student', 'employer', 'admin']);
export const OrgRole = z.enum(['owner', 'recruiter']);
export const OpportunityStatus = z.enum([
  'draft', 'requirements_review', 'requirements_approved', 'assessment_draft', 'published', 'closed',
]);
export const SetStatus = z.enum(['draft', 'approved', 'superseded']);
export const ReqCategory = z.enum([
  'technical_skill', 'communication', 'language', 'certification', 'education', 'experience', 'safety',
  'regulatory', 'physical', 'work_condition', 'other',
]);
export const ReqClassification = z.enum(['essential', 'preferred', 'unclear']);
export const ReqDecision = z.enum(['keep_as_requirement', 'assess_instead', 'make_preferred', 'remove']);
export const CompetencyType = z.enum(['technical', 'communication', 'language', 'judgment', 'domain']);
export const VersionStatus = z.enum(['draft', 'published', 'retired']);
export const ItemType = z.enum(['single_choice', 'multi_choice', 'short_text', 'long_text']);
export const ApplicationStatus = z.enum([
  'draft', 'submitted', 'under_review', 'info_requested', 'interview_invited', 'declined', 'withdrawn',
]);
export const AttemptStatus = z.enum(['in_progress', 'submitted', 'expired_submitted']);
export const EvalStatus = z.enum(['queued', 'running', 'completed', 'partial', 'failed']);
export const ScoreSource = z.enum(['deterministic', 'ai', 'human_override']);
export const CompetencyLevel = z.enum([
  'demonstrated', 'partially_demonstrated', 'not_demonstrated', 'insufficient_evidence',
]);
export const ConfidenceLevel = z.enum(['high', 'medium', 'low']);
export const RepKind = z.enum(['nfc', 'fullwidth', 'halfwidth', 'ascii_folded', 'katakana', 'hiragana', 'custom']);
export const RepSource = z.enum(['deterministic', 'ai_suggested', 'user_entered']);
export const RepStatus = z.enum(['suggested', 'approved', 'rejected']);
export const AiOpKind = z.enum([
  'job_analysis', 'assessment_generation', 'item_regeneration', 'response_evaluation', 'katakana_suggestion', 'interview_guide',
]);
export const AiOpStatus = z.enum(['queued', 'running', 'succeeded', 'failed', 'cancelled']);
export const ConsentKind = z.enum(['terms', 'privacy', 'share_with_employer', 'ai_assisted_evaluation']);
export const ReviewReqStatus = z.enum(['open', 'resolved']);
export const RoleFamily = z.enum([
  'security_ops', 'software_dev', 'data', 'customer_support', 'manufacturing_qa', 'hospitality', 'general',
]);
export const EmploymentType = z.enum(['internship', 'new_graduate', 'full_time', 'part_time', 'contract']);
export const WorkStyle = z.enum(['onsite', 'hybrid', 'remote']);

export const ALL_DB_ENUMS = {
  account_type: AccountType, org_role: OrgRole, opportunity_status: OpportunityStatus, set_status: SetStatus,
  req_category: ReqCategory, req_classification: ReqClassification, req_decision: ReqDecision,
  competency_type: CompetencyType, version_status: VersionStatus, item_type: ItemType,
  application_status: ApplicationStatus, attempt_status: AttemptStatus, eval_status: EvalStatus,
  score_source: ScoreSource, competency_level: CompetencyLevel, confidence_level: ConfidenceLevel,
  rep_kind: RepKind, rep_source: RepSource, rep_status: RepStatus, ai_op_kind: AiOpKind,
  ai_op_status: AiOpStatus, consent_kind: ConsentKind, review_req_status: ReviewReqStatus,
} as const;
