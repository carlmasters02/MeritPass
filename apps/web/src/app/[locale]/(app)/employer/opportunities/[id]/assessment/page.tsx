import { getLocale, getTranslations } from 'next-intl/server';
import { requireOrgMember } from '@/server/authz';
import { getOpportunity } from '@/server/services/opportunities';
import { getCurrentDraftOrPublished, getVersionFull } from '@/server/services/assessments';
import { Panel } from '@/components/ui/primitives';
import { EmptyState } from '@/components/ui/illustrations';
import { OperationProgress } from '@/components/employer/operation-progress';
import { AssessmentEditor, GenerateCard, type AssessmentDTO } from '@/components/employer/assessment-editor';

type Txt = { en?: string; ja?: string } | null;

export default async function AssessmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireOrgMember();
  const [opp, t, locale] = await Promise.all([getOpportunity(s, id), getTranslations('asm'), getLocale()]);
  if (!['requirements_approved', 'assessment_draft', 'published', 'closed'].includes(opp.status)) {
    return <EmptyState title={t('lockedTitle')} body={t('lockedBody')} />;
  }
  const { data: active } = await s.db.from('ai_operations').select('id').eq('kind', 'assessment_generation').eq('subject_id', opp.id)
    .in('status', ['queued', 'running']).order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (active) return <Panel><OperationProgress operationId={active.id} kind="generation" /></Panel>;
  const cur = await getCurrentDraftOrPublished(s, opp.id);
  const { data: failed } = await s.db.from('ai_operations').select('id, error_code, finished_at').eq('kind', 'assessment_generation').eq('subject_id', opp.id)
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (!cur) {
    const { data: set } = await s.db.from('requirement_sets').select('id').eq('opportunity_id', opp.id).eq('status', 'approved').maybeSingle();
    const { data: comps } = set ? await s.db.from('competencies').select('name, is_essential').eq('set_id', set.id) : { data: [] };
    const pick = (x: Txt) => (x ? (locale === 'ja' ? x.ja ?? x.en : x.en ?? x.ja) ?? '' : '');
    return <GenerateCard opportunityId={opp.id} competencies={(comps ?? []).map((c) => ({ name: pick(c.name as Txt), essential: c.is_essential }))}
      lastError={failed && failed.error_code ? failed.error_code : null} />;
  }
  const v = await getVersionFull(s, cur.id);
  const pick = (x: Txt) => (x ? (locale === 'ja' ? x.ja ?? x.en : x.en ?? x.ja) ?? '' : '');
  const compName = new Map(v.competencies.map((c) => [c.id, pick(c.name as Txt)]));
  const dto: AssessmentDTO = {
    versionId: v.id, opportunityId: opp.id, status: v.status as AssessmentDTO['status'], timeLimit: v.time_limit_minutes,
    aiToolsPolicy: v.ai_tools_policy === 'allowed' ? 'allowed' : 'not_allowed',
    instructions: pick(v.instructions as Txt),
    source: v.source.kind === 'template' ? { kind: 'template' } : v.source.provider === 'aiand' ? { kind: 'live', model: v.source.model } : v.source.provider === 'recorded' ? { kind: 'recorded' } : { kind: 'mock' },
    coverage: v.coverage.map((c) => ({ name: compName.get(c.competencyId) ?? c.key, essential: c.essential, items: c.items })),
    sections: v.sections.map((sec) => ({
      id: sec.id, title: pick(sec.title as Txt), kind: sec.stimulus_kind ?? 'none', stimulus: pick(sec.stimulus as Txt),
      items: sec.items.map((i) => {
        const key = (i.assessment_item_keys as unknown as { correct_option_ids: string[] } | null)?.correct_option_ids ?? [];
        const prompt = i.prompt as { en?: string; ja?: string };
        return {
          id: i.id, type: i.type, prompt: i.response_language_policy === 'required:ja' ? prompt.ja ?? pick(prompt) : pick(prompt), promptRaw: prompt,
          policy: i.response_language_policy, competency: compName.get(i.competency_id) ?? '', points: i.points, maxChars: i.max_chars,
          options: (i.options as { id: string; text: { en?: string; ja?: string } }[] | null)?.map((o) => ({ id: o.id, text: pick(o.text), raw: o.text, correct: key.includes(o.id) })) ?? null,
          correct: key,
          rubric: (i.rubric_criteria as unknown as { id: string; key: string; description: Txt; levels: { score: number; descriptor: Txt }[] }[]).map((r) => ({
            id: r.id, key: r.key, description: pick(r.description), raw: r, levels: r.levels.map((l) => ({ score: l.score, descriptor: pick(l.descriptor) })),
          })),
        };
      }),
    })),
  };
  return <AssessmentEditor data={dto} />;
}
