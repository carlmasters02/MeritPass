import 'server-only';
import type { Json } from '@/server/db/database.types';
import { createServiceClient } from './service-client';

// Privileged writers for validated AI output and system transitions (§14.4 rule 3, §16.7).
// Each function re-asserts that the actor is an active member of the owning org before writing (SEC-12).

export class PrivilegedDenied extends Error {
  constructor() {
    super('FORBIDDEN');
  }
}

export async function assertOrgActor(actorId: string, orgId: string) {
  const db = createServiceClient();
  const { data } = await db
    .from('organization_members')
    .select('user_id, profiles!inner(deactivated_at)')
    .eq('org_id', orgId)
    .eq('user_id', actorId)
    .maybeSingle();
  if (!data || (data.profiles as { deactivated_at: string | null }).deactivated_at) throw new PrivilegedDenied();
}

function raise(error: { code?: string; message?: string } | null, what: string): never {
  const e = new Error(`${what}: ${error?.message ?? 'unknown'}`) as Error & { dbCode?: string; dbMessage?: string };
  e.dbCode = error?.code;
  e.dbMessage = error?.message;
  throw e;
}

export async function storeAnalysis(actorId: string, orgId: string, opportunityId: string, operationId: string,
  rows: { summary: unknown; requirements: unknown[]; competencies: unknown[] }) {
  await assertOrgActor(actorId, orgId);
  const db = createServiceClient();
  const { data, error } = await db.rpc('store_analysis', {
    p_opportunity: opportunityId, p_operation: operationId, p_summary: rows.summary as Json,
    p_requirements: rows.requirements as Json, p_competencies: rows.competencies as Json,
  });
  if (error) raise(error, 'store_analysis');
  return data as string;
}

export async function storeAssessmentDraft(actorId: string, orgId: string, opportunityId: string,
  operationId: string | null, payload: unknown, timeLimitMinutes: number) {
  await assertOrgActor(actorId, orgId);
  const db = createServiceClient();
  const { data, error } = await db.rpc('store_assessment_draft', {
    p_opportunity: opportunityId, p_operation: operationId as string, p_payload: payload as Json, p_time_limit: timeLimitMinutes,
  });
  if (error) raise(error, 'store_assessment_draft');
  return data as string;
}

/** Evaluation writers: the system acts after submit_application created the queued evaluation (no user actor). */
export async function loadEvaluationContext(evaluationId: string) {
  const db = createServiceClient();
  const { data: ev, error } = await db.from('evaluations').select('id, org_id, status, attempt_id').eq('id', evaluationId).single();
  if (error || !ev) raise(error, 'load evaluation');
  const { data: attempt } = await db.from('assessment_attempts').select('id, version_id, application_id').eq('id', ev.attempt_id).single();
  if (!attempt) raise(null, 'load attempt');
  const [{ data: sections }, { data: items }, { data: responses }] = await Promise.all([
    db.from('assessment_sections').select('id, ord, title, stimulus, stimulus_kind').eq('version_id', attempt.version_id),
    db.from('assessment_items')
      .select('id, section_id, ord, competency_id, type, prompt, options, response_language_policy, max_chars, points, assessment_item_keys(correct_option_ids), rubric_criteria(id, key, description, levels, max_score)')
      .eq('version_id', attempt.version_id),
    db.from('item_responses').select('id, item_id, selected_option_ids, text_value').eq('attempt_id', attempt.id),
  ]);
  const { data: version } = await db.from('assessment_versions').select('requirement_set_id').eq('id', attempt.version_id).single();
  const { data: competencies } = await db.from('competencies').select('id, key, type, is_essential, required_language')
    .eq('set_id', version!.requirement_set_id);
  return { evaluation: ev, attempt, sections: sections ?? [], items: items ?? [], responses: responses ?? [], competencies: competencies ?? [] };
}

export async function markEvaluation(evaluationId: string, status: 'running' | 'failed', reasons: string[] | null = null) {
  const db = createServiceClient();
  const { error } = await db.rpc('mark_evaluation', { p_eval: evaluationId, p_status: status, p_reasons: reasons as string[] });
  if (error) raise(error, 'mark_evaluation');
}

export async function storeEvaluation(evaluationId: string, args: {
  status: 'completed' | 'partial'; needsReview: boolean; reasons: string[]; promptVersion: string; model: string;
  scores: unknown[]; results: unknown[];
}) {
  const db = createServiceClient();
  const { error } = await db.rpc('store_evaluation', {
    p_eval: evaluationId, p_status: args.status, p_needs_review: args.needsReview, p_reasons: args.reasons,
    p_prompt_version: args.promptVersion, p_model: args.model, p_scores: args.scores as Json, p_results: args.results as Json,
  });
  if (error) raise(error, 'store_evaluation');
}

/** Recompute after an employer override; caller must be an org member (checked here). */
export async function storeCompetencyResults(actorId: string, evaluationId: string, results: unknown[]) {
  const db = createServiceClient();
  const { data: ev } = await db.from('evaluations').select('org_id').eq('id', evaluationId).single();
  if (!ev) throw new PrivilegedDenied();
  await assertOrgActor(actorId, ev.org_id);
  const { error } = await db.rpc('store_competency_results', { p_eval: evaluationId, p_results: results as Json });
  if (error) raise(error, 'store_competency_results');
}

/** Scores visible to the employer for recomputation (current rows only). */
export async function loadScoresForAggregation(actorId: string, evaluationId: string) {
  const db = createServiceClient();
  const { data: ev } = await db.from('evaluations').select('org_id').eq('id', evaluationId).single();
  if (!ev) throw new PrivilegedDenied();
  await assertOrgActor(actorId, ev.org_id);
  const ctx = await loadEvaluationContext(evaluationId);
  const { data: scores } = await db.from('criterion_scores')
    .select('id, item_id, criterion_id, source, score, max_score, run_scores, flags, superseded_by, confirmed_at')
    .eq('evaluation_id', evaluationId).is('superseded_by', null);
  return { ctx, scores: scores ?? [] };
}

export async function expireAttempts() {
  const db = createServiceClient();
  const { data, error } = await db.rpc('expire_attempts');
  if (error) raise(error, 'expire_attempts');
  return data as number;
}

/** Queued evaluations whose processing never started (e.g. after() was cut short) — picked up by the sweep. */
export async function staleQueuedEvaluations(olderThanMs = 60_000) {
  const db = createServiceClient();
  const { data } = await db.from('evaluations').select('id').eq('status', 'queued')
    .lt('created_at', new Date(Date.now() - olderThanMs).toISOString()).limit(10);
  return (data ?? []).map((r) => r.id);
}

/** System: the queued evaluation created by submit_application for an attempt (caller just submitted it). */
export async function queuedEvaluationForAttempt(attemptId: string) {
  const db = createServiceClient();
  const { data } = await db.from('evaluations').select('id').eq('attempt_id', attemptId).eq('status', 'queued').maybeSingle();
  return data?.id ?? null;
}

/** D-20261214-2: interview follow-up questions are written by the server only (no client write policy). */
export async function saveInterviewGuide(args: { evaluationId: string; orgId: string; questions: Json; operationId: string; createdBy: string }) {
  const db = createServiceClient();
  const { error } = await db.from('interview_guides').upsert({
    evaluation_id: args.evaluationId, org_id: args.orgId, questions: args.questions as NonNullable<Json>,
    operation_id: args.operationId, created_by: args.createdBy, created_at: new Date().toISOString(),
  });
  if (error) raise(error, 'save interview guide');
}
