import 'server-only';
import type { CreateOpportunityInput, UpdateOpportunityInput } from '@meritpass/contracts';
import type { OrgSession } from '@/server/authz';
import type { Database } from '@/server/db/database.types';
import { ApiError, mapDbError } from '@/server/http';

// API 7–10 (FR-OPP-01..04). All through the user client: RLS + opportunities_guard enforce org scope and states.

export const OPP_COLUMNS =
  'id, org_id, title, employment_type, role_family, department, location_text, work_style, compensation_text, conditions_text, description_raw, status, current_requirement_set_id, current_assessment_version_id, created_at, updated_at';

export async function createOpportunity(s: OrgSession, input: CreateOpportunityInput) {
  const { data, error } = await s.db.from('opportunities').insert({
    org_id: s.orgId, created_by: s.userId, title: input.title, employment_type: input.employmentType,
    role_family: input.roleFamily, department: input.department ?? null, location_text: input.locationText ?? null, work_style: input.workStyle ?? null,
    compensation_text: input.compensationText ?? null, conditions_text: input.conditionsText ?? null,
    description_raw: input.descriptionRaw,
  }).select(OPP_COLUMNS).single();
  if (error) throw mapDbError(error);
  return data;
}

export async function listOpportunities(s: OrgSession, status?: string) {
  let q = s.db.from('opportunities')
    .select('id, title, status, employment_type, role_family, created_at, updated_at, applications(count)')
    .eq('org_id', s.orgId).order('updated_at', { ascending: false }).limit(50);
  if (status) q = q.eq('status', status as never);
  const { data, error } = await q;
  if (error) throw mapDbError(error);
  return (data ?? []).map(({ applications, ...o }) => ({
    ...o, applicationCount: (applications as unknown as { count: number }[])?.[0]?.count ?? 0,
  }));
}

export async function getOpportunity(s: OrgSession, id: string) {
  const { data, error } = await s.db.from('opportunities').select(OPP_COLUMNS).eq('id', id).eq('org_id', s.orgId).maybeSingle();
  if (error) throw mapDbError(error);
  if (!data) throw new ApiError('NOT_FOUND');
  return data;
}

export async function updateOpportunity(s: OrgSession, id: string, input: UpdateOpportunityInput) {
  const current = await getOpportunity(s, id);
  if (current.updated_at !== input.expectedUpdatedAt && new Date(current.updated_at).getTime() !== new Date(input.expectedUpdatedAt).getTime()) {
    throw new ApiError('CONFLICT');
  }
  if (current.status !== 'draft') throw new ApiError('INVALID_STATE');
  const patch: Database['public']['Tables']['opportunities']['Update'] = {};
  if (input.title !== undefined) patch.title = input.title;
  if (input.employmentType !== undefined) patch.employment_type = input.employmentType;
  if (input.roleFamily !== undefined) patch.role_family = input.roleFamily;
  if (input.locationText !== undefined) patch.location_text = input.locationText;
  if (input.department !== undefined) patch.department = input.department;
  if (input.workStyle !== undefined) patch.work_style = input.workStyle;
  if (input.compensationText !== undefined) patch.compensation_text = input.compensationText;
  if (input.conditionsText !== undefined) patch.conditions_text = input.conditionsText;
  if (input.descriptionRaw !== undefined) patch.description_raw = input.descriptionRaw;
  const { data, error } = await s.db.from('opportunities').update(patch).eq('id', id).select(OPP_COLUMNS).single();
  if (error) throw mapDbError(error);
  return data;
}

export async function closeOpportunity(s: OrgSession, id: string) {
  const current = await getOpportunity(s, id);
  if (!['published', 'assessment_draft'].includes(current.status)) throw new ApiError('INVALID_STATE');
  const { data, error } = await s.db.from('opportunities').update({ status: 'closed' }).eq('id', id).select(OPP_COLUMNS).single();
  if (error) throw mapDbError(error);
  return data;
}
