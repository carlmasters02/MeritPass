import 'server-only';
import type { OrgSession } from '@/server/authz';
import { ApiError, mapDbError } from '@/server/http';
import { loadScoresForAggregation, storeCompetencyResults } from '@/server/privileged/store';
import { aggregate } from './evaluation/scoring';

// Employer review (API 38–43, 53–56; FR-REV-01..10). User client throughout: RLS scopes to the org, and every
// state change runs through a §16.7 definer function. No overall score and no ranking are ever computed (§3.2).

export async function listApplicants(s: OrgSession, opportunityId: string) {
  const { data, error } = await s.db.from('applications')
    .select('id, status, submitted_at, updated_at, identity_snapshot, updated_after_submission, assessment_attempts(status, evaluations(id, status, created_at, needs_human_review, review_reasons, human_review_completed_at, competency_results(level, competencies(key, name, is_essential)))), review_requests(status)')
    .eq('opportunity_id', opportunityId).eq('org_id', s.orgId).neq('status', 'draft').order('submitted_at', { ascending: true });
  if (error) throw mapDbError(error);
  return (data ?? []).map((a) => {
    type Ev = { id: string; status: string; created_at: string; needs_human_review: boolean; review_reasons: string[]; human_review_completed_at: string | null; competency_results: { level: string; competencies: { key: string; name: unknown; is_essential: boolean } }[] };
    type Att = { status: string; evaluations: Ev[] };
    const rawAtt = a.assessment_attempts as unknown as Att | Att[] | null;
    const att = Array.isArray(rawAtt) ? rawAtt[0] : rawAtt; // application_id is unique → PostgREST embeds an object
    const ev = [...(att?.evaluations ?? [])].sort((x, y) => y.created_at.localeCompare(x.created_at))[0] ?? null; // latest
    const id = a.identity_snapshot as { legalName?: string; preferredName?: string | null } | null;
    return {
      id: a.id, status: a.status, submittedAt: a.submitted_at, legalName: id?.legalName ?? '', preferredName: id?.preferredName ?? null,
      evaluation: ev ? {
        id: ev.id, status: ev.status, needsHumanReview: ev.needs_human_review, reviewReasons: ev.review_reasons,
        humanReviewCompleted: !!ev.human_review_completed_at,
        levels: ev.competency_results.map((r) => ({ key: r.competencies.key, name: r.competencies.name, essential: r.competencies.is_essential, level: r.level })),
      } : null,
      openReviewRequest: (a.review_requests as unknown as { status: string }[]).some((r) => r.status === 'open'),
    };
  });
}

export async function getApplicantReview(s: OrgSession, applicationId: string) {
  const { data: app, error } = await s.db.from('applications')
    .select('id, opportunity_id, status, submitted_at, updated_at, motivation, identity_snapshot, details_snapshot, time_accommodation_pct, assessment_version_id, opportunities(title)')
    .eq('id', applicationId).eq('org_id', s.orgId).neq('status', 'draft').maybeSingle();
  if (error) throw mapDbError(error);
  if (!app) throw new ApiError('NOT_FOUND');
  const [{ data: att }, { data: events }, { data: requests }] = await Promise.all([
    s.db.from('assessment_attempts').select('id, status, started_at, submitted_at, deadline_at').eq('application_id', app.id).maybeSingle(),
    s.db.from('application_status_events').select('from_status, to_status, actor_role, note, created_at').eq('application_id', app.id).order('created_at'),
    s.db.from('review_requests').select('id, reason, status, resolution_note, created_at, resolved_at').eq('application_id', app.id).order('created_at'),
  ]);
  const { data: ev } = att
    ? await s.db.from('evaluations').select('id, status, needs_human_review, review_reasons, prompt_version, model, human_review_completed_at, human_review_attested, human_review_summary, completed_at, created_at')
        .eq('attempt_id', att.id).order('created_at', { ascending: false }).limit(1).maybeSingle()
    : { data: null };

  const [{ data: items }, { data: sections }, { data: responses }] = await Promise.all([
    s.db.from('assessment_items').select('id, section_id, ord, competency_id, type, prompt, options, response_language_policy, points, assessment_item_keys(correct_option_ids), rubric_criteria(id, key, description, levels, max_score)')
      .eq('version_id', app.assessment_version_id).order('ord'),
    s.db.from('assessment_sections').select('id, ord, title, stimulus_kind').eq('version_id', app.assessment_version_id).order('ord'),
    att ? s.db.from('item_responses').select('item_id, selected_option_ids, text_value').eq('attempt_id', att.id) : Promise.resolve({ data: [] }),
  ]);
  let competencies: unknown[] = [];
  let remaining = { unreviewedCompetencies: [] as string[], unresolvedCriteria: [] as string[] };
  let aiProvenance: { provider: string; isMock: boolean; model: string | null }[] = [];
  if (ev) {
    const [{ data: results }, { data: scores }, { data: reviews }, { data: views }, { data: rem }, { data: ops }] = await Promise.all([
      s.db.from('competency_results').select('competency_id, level, confidence, score_ratio, items_assessed, has_override, competencies(key, name, description, type, is_essential, weight, required_language)').eq('evaluation_id', ev.id),
      s.db.from('criterion_scores').select('id, item_id, criterion_id, source, score, max_score, run_scores, evidence_quotes, rationale, flags, superseded_by, override_reason, confirmed_at, confirm_reason_code, confirm_note, created_at').eq('evaluation_id', ev.id).order('created_at'),
      s.db.from('competency_reviews').select('competency_id, outcome, note, reviewed_at').eq('evaluation_id', ev.id),
      s.db.from('review_evidence_views').select('competency_id').eq('evaluation_id', ev.id).eq('reviewer_id', s.userId),
      s.db.rpc('review_remaining', { p_eval: ev.id }),
      s.db.from('ai_operations').select('provider, is_mock, model').eq('org_id', s.orgId).eq('kind', 'response_evaluation').eq('correlation_id', `eval_${ev.id}`),
    ]);
    const viewed = new Set((views ?? []).map((v) => v.competency_id));
    const respMap = new Map((responses ?? []).map((r) => [r.item_id, r]));
    competencies = (results ?? []).map((r) => {
      const its = (items ?? []).filter((i) => i.competency_id === r.competency_id);
      return {
        ...r, evidenceViewed: viewed.has(r.competency_id),
        review: (reviews ?? []).find((x) => x.competency_id === r.competency_id) ?? null,
        items: its.map((i) => ({
          ...i, sectionTitle: (sections ?? []).find((x) => x.id === i.section_id)?.title ?? null,
          response: respMap.get(i.id) ?? null,
          scores: (scores ?? []).filter((x) => x.item_id === i.id),
        })),
      };
    });
    const remRow = (rem as { unreviewed_competencies: string[]; unresolved_criteria: string[] }[] | null)?.[0];
    remaining = { unreviewedCompetencies: remRow?.unreviewed_competencies ?? [], unresolvedCriteria: remRow?.unresolved_criteria ?? [] };
    const seen = new Set<string>();
    aiProvenance = (ops ?? []).filter((o) => { const k = `${o.provider}:${o.model}`; if (seen.has(k)) return false; seen.add(k); return true; })
      .map((o) => ({ provider: o.provider, isMock: o.is_mock, model: o.model }));
  }
  return {
    application: app, attempt: att ?? null, events: events ?? [], reviewRequests: requests ?? [],
    evaluation: ev ?? null, competencies, remaining, aiProvenance,
  };
}

const rpcOr = async (p: PromiseLike<{ error: { code?: string; message?: string } | null }>) => {
  const { error } = await p;
  if (error) throw mapDbError(error);
};

export async function setStatus(s: OrgSession, applicationId: string, to: string, note?: string) {
  await rpcOr(s.db.rpc('set_application_status', { p_application: applicationId, p_to: to as never, p_note: note ?? null } as never));
}

export async function setAccommodation(s: OrgSession, applicationId: string, pct: number) {
  await rpcOr(s.db.rpc('set_time_accommodation', { p_application: applicationId, p_pct: pct }));
}

async function recompute(s: OrgSession, evaluationId: string) {
  const { ctx, scores } = await loadScoresForAggregation(s.userId, evaluationId);
  const responses = new Map(ctx.responses.map((r) => [r.item_id, r]));
  const items = ctx.items.map((i) => ({
    id: i.id, competencyId: i.competency_id, points: i.points, type: i.type,
    blank: i.type.endsWith('_text') ? !(responses.get(i.id)?.text_value ?? '').trim() : !(responses.get(i.id)?.selected_option_ids ?? []).length,
  }));
  const results = aggregate([...new Set(ctx.items.map((i) => i.competency_id))], items, scores.map((x) => ({
    itemId: x.item_id, criterionId: x.criterion_id, source: x.source, score: Number(x.score), maxScore: Number(x.max_score),
    runScores: x.run_scores?.map(Number) ?? null, flags: x.flags, confirmed: !!x.confirmed_at,
  })));
  await storeCompetencyResults(s.userId, evaluationId, results);
}

export async function overrideCriterion(s: OrgSession, evaluationId: string, criterionScoreId: string, score: number, reason: string) {
  await rpcOr(s.db.rpc('override_criterion', { p_eval: evaluationId, p_score: criterionScoreId, p_new: score, p_reason: reason }));
  await recompute(s, evaluationId);
}

export async function confirmCriterion(s: OrgSession, evaluationId: string, criterionScoreId: string, reasonCode: string, note?: string) {
  await rpcOr(s.db.rpc('confirm_criterion', { p_eval: evaluationId, p_score: criterionScoreId, p_reason_code: reasonCode, p_note: note ?? null } as never));
  await recompute(s, evaluationId);
}

export async function evidenceViewed(s: OrgSession, evaluationId: string, competencyId: string) {
  await rpcOr(s.db.rpc('record_evidence_view', { p_eval: evaluationId, p_competency: competencyId }));
}

export async function reviewCompetency(s: OrgSession, evaluationId: string, competencyId: string, outcome: string, note?: string) {
  await rpcOr(s.db.rpc('record_competency_review', { p_eval: evaluationId, p_competency: competencyId, p_outcome: outcome, p_note: note ?? null } as never));
}

export async function completeReview(s: OrgSession, evaluationId: string, summary?: string) {
  const { error } = await s.db.rpc('complete_human_review', { p_eval: evaluationId, p_attested: true, p_summary: summary ?? null } as never);
  if (error) {
    if (error.code === '22023') {
      const { data } = await s.db.rpc('review_remaining', { p_eval: evaluationId });
      const r = (data as { unreviewed_competencies: string[]; unresolved_criteria: string[] }[] | null)?.[0];
      throw new ApiError('VALIDATION_FAILED', undefined, [
        ...(r?.unreviewed_competencies ?? []).map((id) => ({ path: `competencies.${id}`, issue: 'review_required' })),
        ...(r?.unresolved_criteria ?? []).map((id) => ({ path: `criteria.${id}`, issue: 'flag_unresolved' })),
      ]);
    }
    throw mapDbError(error);
  }
}

export async function resolveReviewRequest(s: OrgSession, requestId: string, note: string) {
  await rpcOr(s.db.rpc('resolve_review_request', { p_request: requestId, p_note: note }));
}

/** Evaluation id → org-scoped check used by routes (404 when not visible). */
export async function assertEvaluationInOrg(s: OrgSession, evaluationId: string) {
  const { data } = await s.db.from('evaluations').select('id').eq('id', evaluationId).eq('org_id', s.orgId).maybeSingle();
  if (!data) throw new ApiError('NOT_FOUND');
}
