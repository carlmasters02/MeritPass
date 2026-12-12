import 'server-only';
import { createServiceClient } from './service-client';

// API 26 / §17.6: public opportunity by share code. Anonymous callers have no table access, so this privileged
// reader verifies the code itself (valid, not revoked, not expired, opportunity published) and returns an
// allow-listed DTO only. Invalid, revoked and closed links are indistinguishable (404).
export async function getPublicOpportunity(codeHash: string) {
  const db = createServiceClient();
  const { data: link } = await db.from('share_links').select('opportunity_id, expires_at, revoked_at').eq('code_hash', codeHash).maybeSingle();
  if (!link || link.revoked_at || (link.expires_at && new Date(link.expires_at) < new Date())) return null;
  const { data: opp } = await db.from('opportunities')
    .select('title, employment_type, location_text, work_style, compensation_text, conditions_text, status, current_assessment_version_id, organizations(name, name_ja)')
    .eq('id', link.opportunity_id).maybeSingle();
  if (!opp || opp.status !== 'published' || !opp.current_assessment_version_id) return null;
  const { data: v } = await db.from('assessment_versions')
    .select('time_limit_minutes, permitted_resources, language_accommodations, requirement_set_id, instructions')
    .eq('id', opp.current_assessment_version_id).single();
  if (!v) return null;
  const [{ data: comps }, { data: items }, { data: reqs }] = await Promise.all([
    db.from('competencies').select('id, name, type, description, is_essential').eq('set_id', v.requirement_set_id).order('weight', { ascending: false }),
    db.from('assessment_items').select('competency_id').eq('version_id', opp.current_assessment_version_id),
    db.from('requirements').select('original_text, employer_decision, final_classification').eq('set_id', v.requirement_set_id).order('ord'),
  ]);
  const assessed = new Set((items ?? []).map((i) => i.competency_id));
  const org = opp.organizations as unknown as { name: string; name_ja: string | null };
  return {
    org: { name: org.name, nameJa: org.name_ja },
    title: opp.title, employmentType: opp.employment_type, locationText: opp.location_text, workStyle: opp.work_style,
    compensationText: opp.compensation_text, conditionsText: opp.conditions_text,
    competencies: (comps ?? []).map((c) => ({ name: c.name, type: c.type, description: c.description, essential: c.is_essential, assessed: assessed.has(c.id) })),
    // Requirements shown to candidates per employer decisions (§22.6): removed ones hidden; "assess instead" shown as the ability.
    screeningRequirements: (reqs ?? []).filter((r) => r.employer_decision === 'keep_as_requirement').map((r) => ({ text: r.original_text, preferred: r.final_classification === 'preferred' })),
    preferredRequirements: (reqs ?? []).filter((r) => r.employer_decision === 'make_preferred').map((r) => ({ text: r.original_text })),
    assessment: {
      timeLimitMinutes: v.time_limit_minutes, itemCount: items?.length ?? 0, instructions: v.instructions,
      permittedResources: v.permitted_resources, languageAccommodations: v.language_accommodations,
    },
  };
}
