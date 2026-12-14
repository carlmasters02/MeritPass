import 'server-only';
import { createServiceClient } from './service-client';

// Students have no RLS access to opportunities, items or rubrics. These privileged readers first verify ownership
// (application.student_id = caller) and then return candidate-safe DTOs: never keys, rubric internals before
// release, AI rationales before release, or employer notes (SEC-24, §23.9).

type Txt = { en?: string; ja?: string };

async function ownedApplication(studentId: string, applicationId: string) {
  const db = createServiceClient();
  const { data } = await db.from('applications')
    .select('id, status, opportunity_id, assessment_version_id, motivation, submitted_at, created_at, updated_at, time_accommodation_pct, student_id')
    .eq('id', applicationId).maybeSingle();
  return data && data.student_id === studentId ? data : null;
}

export async function listStudentApplications(studentId: string) {
  const db = createServiceClient();
  const { data } = await db.from('applications')
    .select('id, status, submitted_at, created_at, updated_at, opportunities(title, organizations(name, name_ja)), assessment_attempts(status, deadline_at), review_requests(status)')
    .eq('student_id', studentId).order('updated_at', { ascending: false });
  const ids = (data ?? []).map((a) => a.id);
  const released = new Set<string>();
  if (ids.length) {
    const { data: atts } = await db.from('assessment_attempts').select('application_id, evaluations(human_review_completed_at)').in('application_id', ids);
    for (const a of atts ?? []) {
      if ((a.evaluations as unknown as { human_review_completed_at: string | null }[]).some((e) => e.human_review_completed_at)) released.add(a.application_id);
    }
  }
  return (data ?? []).map((a) => {
    const opp = a.opportunities as unknown as { title: string; organizations: { name: string; name_ja: string | null } };
    const rawAtt = a.assessment_attempts as unknown as { status: string; deadline_at: string } | { status: string; deadline_at: string }[] | null;
    const att = (Array.isArray(rawAtt) ? rawAtt[0] : rawAtt) ?? null; // one-to-one embed → object
    return {
      id: a.id, status: a.status, submittedAt: a.submitted_at, updatedAt: a.updated_at, title: opp.title,
      org: { name: opp.organizations.name, nameJa: opp.organizations.name_ja }, attempt: att, resultsReleased: released.has(a.id),
    };
  });
}

export async function getStudentApplication(studentId: string, applicationId: string) {
  const app = await ownedApplication(studentId, applicationId);
  if (!app) return null;
  const db = createServiceClient();
  const [{ data: opp }, { data: v }, { data: att }, { data: consents }] = await Promise.all([
    db.from('opportunities').select('title, employment_type, location_text, work_style, organizations(name, name_ja)').eq('id', app.opportunity_id).single(),
    db.from('assessment_versions').select('time_limit_minutes, instructions, permitted_resources, language_accommodations, ai_tools_policy').eq('id', app.assessment_version_id).single(),
    db.from('assessment_attempts').select('id, status, started_at, deadline_at, submitted_at').eq('application_id', app.id).maybeSingle(),
    db.from('consent_records').select('kind, policy_version, granted_at').eq('user_id', studentId).is('withdrawn_at', null).eq('context->>application_id', app.id),
  ]);
  const org = (opp?.organizations ?? { name: '', name_ja: null }) as unknown as { name: string; name_ja: string | null };
  return {
    id: app.id, status: app.status, motivation: app.motivation, submittedAt: app.submitted_at, updatedAt: app.updated_at,
    timeAccommodationPct: app.time_accommodation_pct,
    opportunity: { title: opp?.title ?? '', employmentType: opp?.employment_type, locationText: opp?.location_text, workStyle: opp?.work_style, org: { name: org.name, nameJa: org.name_ja } },
    assessment: v ? { timeLimitMinutes: v.time_limit_minutes, instructions: v.instructions, permittedResources: v.permitted_resources, languageAccommodations: v.language_accommodations, aiToolsPolicy: v.ai_tools_policy as 'allowed' | 'not_allowed' } : null,
    attempt: att ?? null,
    consents: (consents ?? []).map((c) => c.kind),
  };
}

/** Deterministic per-attempt shuffle (§23.9): option order seeded by attempt ID. */
function seededShuffle<T>(arr: T[], seed: string): T[] {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

const candidateText = (t: Txt | null, policy: string): Txt | null =>
  !t ? null : policy === 'required:ja' ? { ja: t.ja ?? t.en } : t;

/** AttemptView (§17.4). Lazily expires an attempt whose deadline passed ("next request" rule, §23.2). */
export async function getAttemptView(studentId: string, attemptId: string) {
  const db = createServiceClient();
  const { data: att } = await db.from('assessment_attempts')
    .select('id, status, deadline_at, started_at, version_id, application_id, applications!inner(student_id)')
    .eq('id', attemptId).maybeSingle();
  if (!att || (att.applications as unknown as { student_id: string }).student_id !== studentId) return null;
  let status = att.status;
  if (status === 'in_progress' && new Date(att.deadline_at) < new Date()) {
    const { data } = await db.rpc('submit_attempt', { p_attempt: att.id });
    status = (data as typeof status) ?? 'expired_submitted';
  }
  const [{ data: sections }, { data: items }, { data: responses }, { data: version }] = await Promise.all([
    db.from('assessment_sections').select('id, ord, title, stimulus, stimulus_kind').eq('version_id', att.version_id).order('ord'),
    db.from('assessment_items').select('id, section_id, ord, competency_id, type, prompt, options, response_language_policy, max_chars, competencies(name)').eq('version_id', att.version_id).order('ord'),
    db.from('item_responses').select('item_id, revision, selected_option_ids, text_value, updated_at').eq('attempt_id', att.id),
    db.from('assessment_versions').select('time_limit_minutes, instructions, permitted_resources, language_accommodations, ai_tools_policy').eq('id', att.version_id).single(),
  ]);
  const remainingSeconds = status === 'in_progress' ? Math.max(0, Math.floor((new Date(att.deadline_at).getTime() - Date.now()) / 1000)) : 0;
  return {
    attemptId: att.id, applicationId: att.application_id, status, remainingSeconds, deadlineAt: att.deadline_at,
    instructions: version?.instructions ?? null, permittedResources: version?.permitted_resources ?? null,
    languageAccommodations: version?.language_accommodations ?? null, timeLimitMinutes: version?.time_limit_minutes ?? null,
    aiToolsPolicy: (version?.ai_tools_policy ?? 'not_allowed') as 'allowed' | 'not_allowed',
    sections: (sections ?? []).map((sec) => {
      const its = (items ?? []).filter((i) => i.section_id === sec.id);
      const allJa = its.length > 0 && its.every((i) => i.response_language_policy === 'required:ja');
      return {
        id: sec.id, title: sec.title as Txt, stimulusKind: sec.stimulus_kind ?? 'none',
        stimulus: candidateText(sec.stimulus as Txt | null, allJa ? 'required:ja' : 'any'),
        items: its.map((i) => ({
          id: i.id, type: i.type, prompt: candidateText(i.prompt as Txt, i.response_language_policy),
          options: i.options ? seededShuffle(i.options as { id: string; text: Txt }[], `${att.id}:${i.id}`).map((o) => ({ id: o.id, text: candidateText(o.text, i.response_language_policy) })) : null,
          responseLanguagePolicy: i.response_language_policy, maxChars: i.max_chars,
          competencyName: (i.competencies as unknown as { name: Txt }).name,
        })),
      };
    }),
    responses: Object.fromEntries((responses ?? []).map((r) => [r.item_id, {
      revision: r.revision, selectedOptionIds: r.selected_option_ids ?? undefined, textValue: r.text_value ?? undefined, savedAt: r.updated_at,
    }])),
  };
}

/** Student results (API 36, FR-RES-01/02): only after the employer completed human review. Verified through the
 * caller's own RLS view of the evaluation (released policy), then enriched with names and released evidence. */
export async function getStudentResults(studentId: string, applicationId: string, releasedEvaluationId: string) {
  const app = await ownedApplication(studentId, applicationId);
  if (!app) return null;
  const db = createServiceClient();
  const { data: ev } = await db.from('evaluations').select('id, human_review_completed_at, attempt_id, assessment_attempts!inner(application_id)')
    .eq('id', releasedEvaluationId).maybeSingle();
  if (!ev || !ev.human_review_completed_at || (ev.assessment_attempts as unknown as { application_id: string }).application_id !== app.id) return null;
  const [{ data: results }, { data: scores }, { data: items }, { data: rr }] = await Promise.all([
    db.from('competency_results').select('competency_id, level, confidence, items_assessed, has_override, competencies(name, description, type)').eq('evaluation_id', ev.id),
    db.from('criterion_scores').select('item_id, criterion_id, evidence_quotes, source, superseded_by').eq('evaluation_id', ev.id).is('superseded_by', null),
    db.from('assessment_items').select('id, competency_id, prompt, response_language_policy').eq('version_id', app.assessment_version_id),
    db.from('review_requests').select('id, status, created_at, resolution_note').eq('application_id', app.id).order('created_at', { ascending: false }),
  ]);
  const { data: criteria } = await db.from('rubric_criteria').select('id, description').in('item_id', (items ?? []).map((i) => i.id));
  const critMap = new Map((criteria ?? []).map((c) => [c.id, c.description]));
  return {
    releasedAt: ev.human_review_completed_at, status: app.status,
    competencies: (results ?? []).map((r) => {
      const c = r.competencies as unknown as { name: Txt; description: Txt; type: string };
      const its = (items ?? []).filter((i) => i.competency_id === r.competency_id);
      return {
        name: c.name, description: c.description, type: c.type, level: r.level, confidence: r.confidence, itemsAssessed: r.items_assessed,
        evidence: (scores ?? []).filter((s) => its.some((i) => i.id === s.item_id) && (s.evidence_quotes as string[]).length)
          .map((s) => ({ criterion: s.criterion_id ? critMap.get(s.criterion_id) ?? null : null, quotes: s.evidence_quotes as string[] })),
      };
    }),
    reviewRequests: rr ?? [],
  };
}
