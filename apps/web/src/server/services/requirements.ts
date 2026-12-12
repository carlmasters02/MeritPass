import 'server-only';
import type { RequirementSetEdit } from '@meritpass/contracts';
import type { OrgSession } from '@/server/authz';
import { ApiError, mapDbError } from '@/server/http';

// API 12–14 (FR-ANL-05..08). User client: RLS scopes to org; triggers keep approved sets immutable.

export async function getRequirementSet(s: OrgSession, setId: string) {
  const { data: set, error } = await s.db.from('requirement_sets')
    .select('id, opportunity_id, org_id, version, status, source_operation_id, analysis_summary, approved_at, created_at')
    .eq('id', setId).eq('org_id', s.orgId).maybeSingle();
  if (error) throw mapDbError(error);
  if (!set) throw new ApiError('NOT_FOUND');
  const [{ data: requirements }, { data: competencies }, { data: op }] = await Promise.all([
    s.db.from('requirements').select('id, ord, original_text, source_span, category, ai_classification, ai_flags, ai_rationale, ai_confidence, ai_suggested_method, clarification_question, employer_decision, employer_note, final_classification, origin')
      .eq('set_id', setId).order('ord'),
    s.db.from('competencies').select('id, key, name, type, description, indicators, is_essential, weight, required_language, derived_from_requirement_ids, origin')
      .eq('set_id', setId).order('weight', { ascending: false }),
    set.source_operation_id
      ? s.db.from('ai_operations').select('provider, model, is_mock, prompt_version, finished_at').eq('id', set.source_operation_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  return {
    ...set,
    requirements: (requirements ?? []).map((r) => ({ ...r, flagged: r.ai_flags.some((f) => f !== 'vague_requirement') })),
    competencies: competencies ?? [],
    aiSource: op ?? null,
  };
}

export async function saveRequirementDecisions(s: OrgSession, setId: string, input: RequirementSetEdit) {
  const set = await getRequirementSet(s, setId);
  if (set.status !== 'draft') throw new ApiError('INVALID_STATE');
  const known = new Set(set.requirements.map((r) => r.id));
  for (const r of input.requirements) {
    if (!known.has(r.id)) throw new ApiError('NOT_FOUND');
    const { error } = await s.db.from('requirements')
      .update({ employer_decision: r.decision, employer_note: r.note?.trim() || null }).eq('id', r.id).eq('set_id', setId);
    if (error) throw mapDbError(error);
  }
  const knownC = new Set(set.competencies.map((c) => c.id));
  for (const c of input.competencies) {
    if (!knownC.has(c.id)) throw new ApiError('NOT_FOUND');
    const patch: { is_essential?: boolean; weight?: number } = {};
    if (c.isEssential !== undefined) patch.is_essential = c.isEssential;
    if (c.weight !== undefined) patch.weight = c.weight;
    if (Object.keys(patch).length) {
      const { error } = await s.db.from('competencies').update(patch).eq('id', c.id).eq('set_id', setId);
      if (error) throw mapDbError(error);
    }
  }
  return getRequirementSet(s, setId);
}

export async function approveRequirementSet(s: OrgSession, setId: string) {
  await getRequirementSet(s, setId);
  const { error } = await s.db.rpc('approve_requirement_set', { p_set: setId });
  if (error) throw mapDbError(error);
  return getRequirementSet(s, setId);
}
