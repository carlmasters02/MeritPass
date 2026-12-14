import 'server-only';
import { after } from 'next/server';
import type { ItemEdit } from '@meritpass/contracts';
import type { OrgSession } from '@/server/authz';
import type { Json } from '@/server/db/database.types';

type JsonObj = NonNullable<Json>;
import { ApiError, mapDbError } from '@/server/http';
import { log } from '@/server/log';
import { assessmentGenerationModule, planItems, POINTS, trimDraft, type AssessmentGenerationInput } from '@/server/ai/prompts/assessment-generation';
import { canonicalHash, enqueueOperation, executeOperation } from '@/server/ai/run-operation';
import { findRecordedOutput, insertOperation, updateOperation } from '@/server/privileged/ai-operations';
import { AssessmentDraftOutput } from '@meritpass/contracts';
import { storeAssessmentDraft } from '@/server/privileged/store';
import { buildTemplateDraft, TEMPLATE_ID } from './assessment-template';
import { getOpportunity } from './opportunities';
import '@/server/ai/mock-fixtures';

// API 16–23 (FR-ASM-01..09; HCT reduced editor). Draft content is written atomically by store_assessment_draft.

async function approvedSet(s: OrgSession, opportunityId: string) {
  const opp = await getOpportunity(s, opportunityId);
  if (!['requirements_approved', 'assessment_draft', 'published'].includes(opp.status)) throw new ApiError('INVALID_STATE');
  const { data: set } = await s.db.from('requirement_sets').select('id').eq('opportunity_id', opp.id).eq('status', 'approved').maybeSingle();
  if (!set) throw new ApiError('INVALID_STATE');
  const { data: comps } = await s.db.from('competencies').select('key, type, is_essential, required_language, name, description, weight').eq('set_id', set.id);
  return { opp, setId: set.id, competencies: comps ?? [] };
}

const withPoints = (draft: ReturnType<typeof buildTemplateDraft> | { sections: { items: { type: string; points?: number }[] }[] }) => ({
  ...draft,
  sections: draft.sections.map((sec) => ({ ...sec, items: sec.items.map((it) => ({ ...it, points: it.points ?? POINTS[it.type] ?? 3 })) })),
});

/** T-H.01 / C2: deterministic template draft (labeled "Template"). */
export async function createTemplateDraft(s: OrgSession, opportunityId: string) {
  const { opp, competencies } = await approvedSet(s, opportunityId);
  const draft = buildTemplateDraft(competencies.map((c) => ({ ...c, name: c.name as { en?: string; ja?: string } })));
  const versionId = await storeAssessmentDraft(s.userId, s.orgId, opp.id, null, withPoints(draft), draft.estimatedMinutes)
    .catch((e: { dbMessage?: string; dbCode?: string }) => { throw mapDbError({ code: e.dbCode, message: e.dbMessage }); });
  return { versionId, source: TEMPLATE_ID };
}

/** API 16: live generation (differentiator 1). Async; returns the operation id. */
export async function startGeneration(s: OrgSession, opportunityId: string, targetMinutes: number | undefined, correlationId: string) {
  const { opp, competencies } = await approvedSet(s, opportunityId);
  const input: AssessmentGenerationInput = {
    title: opp.title, roleFamily: opp.role_family, targetMinutes: targetMinutes ?? 35,
    competencies: competencies.map((c) => ({
      key: c.key, type: c.type, isEssential: c.is_essential, requiredLanguage: c.required_language,
      name: c.name as { en?: string; ja?: string }, description: c.description as { en?: string; ja?: string }, weight: c.weight,
    })),
  };
  input.plan = planItems(input.competencies);
  const op = await enqueueOperation(assessmentGenerationModule, input, {
    orgId: s.orgId, actorId: s.userId, subjectType: 'opportunity', subjectId: opp.id, exemplarSetId: null, correlationId,
  });
  if (!op) throw new ApiError('INVALID_STATE', 'A generation is already running.');
  after(async () => {
    try {
      const res = await executeOperation(op.id, assessmentGenerationModule, input, []);
      const draft = res.ok ? trimDraft(input, res.output) : null;
      if (draft) {
        await storeDraft(s, opp.id, op.id, draft, input.targetMinutes);
        await updateOperation(op.id, { status: 'succeeded', stage: 'done', finished_at: new Date().toISOString() });
        return;
      }
      if (res.ok) await updateOperation(op.id, { status: 'failed', error_code: 'AI_OUTPUT_INVALID', finished_at: new Date().toISOString() });
      await recordedFallback(s, opp.id, input, correlationId);
    } catch (err) {
      log.error({ opId: op.id, err: err instanceof Error ? err.message.slice(0, 200) : 'unknown' }, 'generation failed');
      await updateOperation(op.id, { status: 'failed', error_code: 'INTERNAL', finished_at: new Date().toISOString() }).catch(() => {});
    }
  });
  return { operationId: op.id, status: 'queued' as const };
}

async function storeDraft(s: OrgSession, oppId: string, opId: string, draft: NonNullable<ReturnType<typeof trimDraft>>, target: number) {
  const minutes = draft.sections.flatMap((x) => x.items).reduce((a, i) => a + i.estimatedMinutes, 0);
  await storeAssessmentDraft(s.userId, s.orgId, oppId, opId, withPoints(draft), Math.max(10, Math.min(120, minutes || target)));
}

/** §19.8: when live generation fails, reuse the latest successful live ai& output for the identical input, stored
 * under a separate operation with provider='recorded' so the UI labels it "Recorded" (never presented as live). */
async function recordedFallback(s: OrgSession, oppId: string, input: AssessmentGenerationInput, correlationId: string) {
  const hash = canonicalHash(input);
  const rec = await findRecordedOutput('assessment_generation', hash);
  const parsed = rec ? AssessmentDraftOutput.safeParse(rec.output) : null;
  const draft = parsed?.success ? trimDraft(input, parsed.data) : null;
  if (!draft) return;
  const op = await insertOperation({
    kind: 'assessment_generation', orgId: s.orgId, actorId: s.userId, subjectType: 'opportunity', subjectId: oppId,
    provider: 'recorded', model: rec!.model ?? 'recorded', promptId: assessmentGenerationModule.id,
    promptVersion: assessmentGenerationModule.version, exemplarSetId: null, inputHash: hash, correlationId,
  });
  if (!op) return;
  await storeDraft(s, oppId, op.id, draft, input.targetMinutes);
  await updateOperation(op.id, { status: 'succeeded', stage: 'done', finished_at: new Date().toISOString() });
  log.warn({ oppId, recordedFrom: rec!.id }, 'generation used recorded fallback');
}

export async function getVersionFull(s: OrgSession, versionId: string) {
  const { data: v, error } = await s.db.from('assessment_versions')
    .select('id, opportunity_id, requirement_set_id, version, status, time_limit_minutes, instructions, permitted_resources, language_accommodations, ai_tools_policy, generated_by_operation_id, content_hash, published_at, created_at')
    .eq('id', versionId).eq('org_id', s.orgId).maybeSingle();
  if (error) throw mapDbError(error);
  if (!v) throw new ApiError('NOT_FOUND');
  const [{ data: sections }, { data: items }, { data: comps }, { data: op }] = await Promise.all([
    s.db.from('assessment_sections').select('id, ord, title, stimulus, stimulus_kind').eq('version_id', versionId).order('ord'),
    s.db.from('assessment_items').select('id, section_id, ord, competency_id, type, prompt, options, response_language_policy, max_chars, points, assessment_item_keys(correct_option_ids, explanation), rubric_criteria(id, key, description, levels, max_score)')
      .eq('version_id', versionId).order('ord'),
    s.db.from('competencies').select('id, key, name, type, is_essential, required_language').eq('set_id', v.requirement_set_id),
    v.generated_by_operation_id
      ? s.db.from('ai_operations').select('provider, model, is_mock').eq('id', v.generated_by_operation_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const covered = new Set((items ?? []).map((i) => i.competency_id));
  return {
    ...v,
    source: op ? { kind: 'ai' as const, ...op } : { kind: 'template' as const },
    sections: (sections ?? []).map((sec) => ({ ...sec, items: (items ?? []).filter((i) => i.section_id === sec.id) })),
    competencies: comps ?? [],
    coverage: (comps ?? []).map((c) => ({ competencyId: c.id, key: c.key, essential: c.is_essential, items: (items ?? []).filter((i) => i.competency_id === c.id).length, covered: covered.has(c.id) })),
  };
}

export async function getCurrentDraftOrPublished(s: OrgSession, opportunityId: string) {
  const { data } = await s.db.from('assessment_versions').select('id, status, version').eq('opportunity_id', opportunityId)
    .in('status', ['draft', 'published']).order('version', { ascending: false }).limit(1).maybeSingle();
  return data;
}

async function draftVersion(s: OrgSession, versionId: string) {
  const v = await getVersionFull(s, versionId);
  if (v.status !== 'draft') throw new ApiError('INVALID_STATE');
  return v;
}

export async function updateVersion(s: OrgSession, versionId: string, patch: { timeLimitMinutes?: number; instructions?: JsonObj; permittedResources?: JsonObj; languageAccommodations?: JsonObj; aiToolsPolicy?: 'allowed' | 'not_allowed' }) {
  await draftVersion(s, versionId);
  const { error } = await s.db.from('assessment_versions').update({
    ...(patch.timeLimitMinutes !== undefined ? { time_limit_minutes: patch.timeLimitMinutes } : {}),
    ...(patch.instructions !== undefined ? { instructions: patch.instructions } : {}),
    ...(patch.permittedResources !== undefined ? { permitted_resources: patch.permittedResources } : {}),
    ...(patch.languageAccommodations !== undefined ? { language_accommodations: patch.languageAccommodations } : {}),
    ...(patch.aiToolsPolicy !== undefined ? { ai_tools_policy: patch.aiToolsPolicy } : {}),
  }).eq('id', versionId);
  if (error) throw mapDbError(error);
  return getVersionFull(s, versionId);
}

/** API 19: replace item text, options, key and rubric (reduced editor: type and competency stay). */
export async function replaceItem(s: OrgSession, versionId: string, itemId: string, input: ItemEdit) {
  const v = await draftVersion(s, versionId);
  const item = v.sections.flatMap((x) => x.items).find((i) => i.id === itemId);
  if (!item) throw new ApiError('NOT_FOUND');
  if (input.type !== item.type) throw new ApiError('VALIDATION_FAILED', undefined, [{ path: 'type', issue: 'type_change_not_supported' }]);
  const isChoice = item.type === 'single_choice' || item.type === 'multi_choice';
  if (isChoice) {
    const ids = (input.options ?? []).map((o) => o.id);
    const correct = input.correctOptionIds ?? [];
    if (ids.length < 2 || !correct.length || correct.some((c) => !ids.includes(c)) || (item.type === 'single_choice' && correct.length !== 1)) {
      throw new ApiError('VALIDATION_FAILED', undefined, [{ path: 'correctOptionIds', issue: 'invalid_key' }]);
    }
  } else if (!input.rubric?.length) {
    throw new ApiError('VALIDATION_FAILED', undefined, [{ path: 'rubric', issue: 'required' }]);
  }
  const { error } = await s.db.from('assessment_items').update({
    prompt: input.prompt, options: isChoice ? (input.options as Json) : null, max_chars: isChoice ? null : input.maxChars,
    ...(input.points ? { points: input.points } : {}),
  }).eq('id', itemId);
  if (error) throw mapDbError(error);
  if (isChoice) {
    const { error: e2 } = await s.db.from('assessment_item_keys').update({ correct_option_ids: input.correctOptionIds ?? [] }).eq('item_id', itemId);
    if (e2) throw mapDbError(e2);
  } else {
    const { error: e3 } = await s.db.from('rubric_criteria').delete().eq('item_id', itemId);
    if (e3) throw mapDbError(e3);
    const { error: e4 } = await s.db.from('rubric_criteria').insert((input.rubric ?? []).map((r) => ({
      item_id: itemId, key: r.key, description: r.description as JsonObj, levels: r.levels as JsonObj,
    })));
    if (e4) throw mapDbError(e4);
  }
  return getVersionFull(s, versionId);
}

export async function deleteItem(s: OrgSession, versionId: string, itemId: string) {
  const v = await draftVersion(s, versionId);
  if (!v.sections.flatMap((x) => x.items).some((i) => i.id === itemId)) throw new ApiError('NOT_FOUND');
  const { error } = await s.db.from('assessment_items').delete().eq('id', itemId);
  if (error) throw mapDbError(error);
  return getVersionFull(s, versionId);
}

export async function updateSection(s: OrgSession, versionId: string, sectionId: string, patch: { title?: JsonObj; stimulus?: JsonObj | null }) {
  const v = await draftVersion(s, versionId);
  if (!v.sections.some((x) => x.id === sectionId)) throw new ApiError('NOT_FOUND');
  const { error } = await s.db.from('assessment_sections').update({
    ...(patch.title !== undefined ? { title: patch.title } : {}), ...(patch.stimulus !== undefined ? { stimulus: patch.stimulus } : {}),
  }).eq('id', sectionId);
  if (error) throw mapDbError(error);
  return getVersionFull(s, versionId);
}

/** API 22: publish checks (same as publish_assessment_version, reported per problem). */
export async function validateVersion(s: OrgSession, versionId: string) {
  const v = await getVersionFull(s, versionId);
  const problems: { code: string; ref?: string }[] = [];
  const items = v.sections.flatMap((x) => x.items);
  if (!items.length) problems.push({ code: 'no_items' });
  for (const c of v.coverage) if (c.essential && !c.covered) problems.push({ code: 'essential_competency_uncovered', ref: c.key });
  for (const i of items) {
    const key = i.assessment_item_keys as unknown as { correct_option_ids: string[] } | null;
    if (i.type.endsWith('_choice') && !key?.correct_option_ids?.length) problems.push({ code: 'missing_key', ref: i.id });
    if (i.type.endsWith('_text') && !(i.rubric_criteria as unknown[]).length) problems.push({ code: 'missing_rubric', ref: i.id });
  }
  return { ok: problems.length === 0, problems };
}

export async function publishVersion(s: OrgSession, versionId: string) {
  const v = await draftVersion(s, versionId);
  const report = await validateVersion(s, versionId);
  if (!report.ok) throw new ApiError('VALIDATION_FAILED', undefined, report.problems.map((p) => ({ path: p.ref ?? '', issue: p.code })));
  const hash = canonicalHash({ v: v.time_limit_minutes, i: v.instructions, s: v.sections });
  const { error } = await s.db.rpc('publish_assessment_version', { p_version: versionId, p_hash: hash });
  if (error) throw mapDbError(error);
  return getVersionFull(s, versionId);
}
