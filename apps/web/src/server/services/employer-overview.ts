import 'server-only';
import type { OrgSession } from '@/server/authz';
import { mapDbError } from '@/server/http';

// Employer dashboard, applicants, assessments and search (design brief screen 1). User client: RLS scopes to the org.

type EvalRow = { id: string; status: string; needs_human_review: boolean; human_review_completed_at: string | null; created_at: string };
const one = <T,>(x: T | T[] | null | undefined): T | null => (Array.isArray(x) ? x[0] ?? null : x ?? null);
const latest = (es: EvalRow[] | null | undefined) => [...(es ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null;

export async function listOrgApplicants(s: OrgSession, q?: string) {
  let query = s.db.from('applications')
    .select('id, status, submitted_at, identity_snapshot, opportunity_id, opportunities(title), assessment_attempts(evaluations(id, status, needs_human_review, human_review_completed_at, created_at)), review_requests(status)')
    .eq('org_id', s.orgId).neq('status', 'draft').order('submitted_at', { ascending: false }).limit(200);
  if (q) query = query.ilike('identity_snapshot->>legalName', `%${q.replace(/[%_]/g, '')}%`);
  const { data, error } = await query;
  if (error) throw mapDbError(error);
  return (data ?? []).map((a) => {
    const att = one(a.assessment_attempts as unknown as { evaluations: EvalRow[] } | { evaluations: EvalRow[] }[]);
    const ev = latest(att?.evaluations);
    const id = a.identity_snapshot as { legalName?: string; preferredName?: string | null } | null;
    return {
      id: a.id, status: a.status, submittedAt: a.submitted_at, legalName: id?.legalName ?? '', opportunityId: a.opportunity_id,
      opportunityTitle: (a.opportunities as unknown as { title: string } | null)?.title ?? '',
      evaluationStatus: ev?.status ?? null, needsReview: ev?.needs_human_review ?? false, reviewed: !!ev?.human_review_completed_at,
      openRequest: (a.review_requests as unknown as { status: string }[]).some((r) => r.status === 'open'),
    };
  });
}

export async function listOrgAssessments(s: OrgSession) {
  const { data, error } = await s.db.from('assessment_versions')
    .select('id, version, status, time_limit_minutes, created_at, published_at, generated_by_operation_id, opportunity_id, opportunities!assessment_versions_opportunity_id_fkey(title, status), assessment_items(count)')
    .eq('org_id', s.orgId).in('status', ['draft', 'published']).order('created_at', { ascending: false });
  if (error) throw mapDbError(error);
  return (data ?? []).map((v) => ({
    id: v.id, version: v.version, status: v.status, timeLimit: v.time_limit_minutes, createdAt: v.created_at, publishedAt: v.published_at,
    aiGenerated: !!v.generated_by_operation_id, opportunityId: v.opportunity_id,
    opportunityTitle: (v.opportunities as unknown as { title: string } | null)?.title ?? '',
    items: (v.assessment_items as unknown as { count: number }[])?.[0]?.count ?? 0,
  }));
}

export async function employerOverview(s: OrgSession) {
  const [{ data: opps, error }, applicants] = await Promise.all([
    s.db.from('opportunities').select('id, title, status, updated_at, applications(count)').eq('org_id', s.orgId).order('updated_at', { ascending: false }),
    listOrgApplicants(s),
  ]);
  if (error) throw mapDbError(error);
  const list = (opps ?? []).map((o) => ({ id: o.id, title: o.title, status: o.status, updatedAt: o.updated_at, applicants: (o.applications as unknown as { count: number }[])?.[0]?.count ?? 0 }));
  const toReview = applicants.filter((a) => a.evaluationStatus && ['completed', 'partial'].includes(a.evaluationStatus) && !a.reviewed);
  return {
    active: list.filter((o) => o.status === 'published'),
    pendingRequirements: list.filter((o) => o.status === 'requirements_review'),
    needsAnalysis: list.filter((o) => o.status === 'draft'),
    assessmentDrafts: list.filter((o) => o.status === 'requirements_approved' || o.status === 'assessment_draft'),
    recentApplicants: applicants.slice(0, 5),
    attention: {
      reviewsWaiting: toReview.length, firstReviewId: toReview[0]?.id ?? null,
      openRequests: applicants.filter((a) => a.openRequest).length,
      requirementReviews: list.filter((o) => o.status === 'requirements_review').length,
      drafts: list.filter((o) => o.status === 'draft').length,
    },
    counts: { opportunities: list.length, applicants: applicants.length },
  };
}

export async function searchOrg(s: OrgSession, q: string) {
  const term = q.trim().slice(0, 80);
  if (!term) return { opportunities: [], applicants: [] };
  const { data: opps } = await s.db.from('opportunities').select('id, title, status').eq('org_id', s.orgId).ilike('title', `%${term.replace(/[%_]/g, '')}%`).limit(20);
  return { opportunities: opps ?? [], applicants: (await listOrgApplicants(s, term)).slice(0, 20) };
}
