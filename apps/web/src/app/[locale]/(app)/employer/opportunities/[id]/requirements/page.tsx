import { getLocale, getTranslations } from 'next-intl/server';
import { requireOrgMember } from '@/server/authz';
import { getOpportunity } from '@/server/services/opportunities';
import { getRequirementSet } from '@/server/services/requirements';
import { Panel } from '@/components/ui/primitives';
import { EmptyState } from '@/components/ui/illustrations';
import { OperationProgress } from '@/components/employer/operation-progress';
import { StartAnalysisButton } from '@/components/employer/start-analysis-button';
import { RequirementsReview, type RequirementsDTO } from '@/components/employer/requirements-review';

type Txt = { en?: string; ja?: string } | null;

export default async function RequirementsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ op?: string }> }) {
  const [{ id }, { op }] = await Promise.all([params, searchParams]);
  const s = await requireOrgMember();
  const [opp, t, locale] = await Promise.all([getOpportunity(s, id), getTranslations('req'), getLocale()]);
  const { data: active } = await s.db.from('ai_operations').select('id, status').eq('kind', 'job_analysis').eq('subject_id', opp.id)
    .in('status', ['queued', 'running']).order('created_at', { ascending: false }).limit(1).maybeSingle();
  const { data: last } = op ? await s.db.from('ai_operations').select('id, status').eq('id', op).eq('subject_id', opp.id).maybeSingle() : { data: null };
  const running = active?.id ?? (last && last.status === 'failed' && !opp.current_requirement_set_id ? last.id : null);
  if (running) return <Panel><OperationProgress operationId={running} kind="analysis" /></Panel>;
  if (!opp.current_requirement_set_id) {
    return <EmptyState title={t('noneTitle')} body={t('noneBody')} action={<div className="w-64"><StartAnalysisButton opportunityId={opp.id} /></div>} />;
  }
  const set = await getRequirementSet(s, opp.current_requirement_set_id);
  const pick = (x: Txt) => (x ? (locale === 'ja' ? x.ja ?? x.en : x.en ?? x.ja) ?? '' : '');
  const summary = set.analysis_summary as { summary?: Txt; duties?: { id: string; text: Txt; sourceQuote: string }[] } | null;
  const dto: RequirementsDTO = {
    setId: set.id, opportunityId: opp.id, status: set.status as RequirementsDTO['status'],
    summary: pick(summary?.summary ?? null),
    duties: (summary?.duties ?? []).map((d) => ({ id: d.id, text: pick(d.text), quote: d.sourceQuote })),
    provenance: !set.aiSource ? null : set.aiSource.is_mock ? { kind: set.aiSource.model?.startsWith('recorded') ? 'recorded' : 'mock' } : { kind: 'live', model: set.aiSource.model },
    requirements: set.requirements.map((r) => ({
      id: r.id, text: r.original_text, category: r.category, aiClassification: r.ai_classification, flags: r.ai_flags, flagged: r.flagged,
      rationale: pick(r.ai_rationale as Txt), method: pick(r.ai_suggested_method as Txt), question: pick(r.clarification_question as Txt),
      confidence: r.ai_confidence, origin: r.origin, decision: r.employer_decision, note: r.employer_note,
    })),
    competencies: set.competencies.map((c) => ({
      id: c.id, name: pick(c.name as Txt), description: pick(c.description as Txt), type: c.type, essential: c.is_essential, weight: c.weight,
      requiredLanguage: c.required_language, from: c.derived_from_requirement_ids,
    })),
    seeded: !set.source_operation_id,
    description: opp.description_raw,
  };
  return <RequirementsReview data={dto} />;
}
