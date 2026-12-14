import 'server-only';
import type { OrgSession } from '@/server/authz';
import type { Json } from '@/server/db/database.types';
import { ApiError, mapDbError } from '@/server/http';
import { minimizeAnswer } from '@/server/ai/minimize';
import { interviewGuideModule, type InterviewGuideInput } from '@/server/ai/prompts/interview-guide';
import { enqueueOperation, executeOperation } from '@/server/ai/run-operation';
import { updateOperation } from '@/server/privileged/ai-operations';
import { loadEvaluationContext, saveInterviewGuide } from '@/server/privileged/store';
import { enforceRateLimit } from '@/server/rate-limit';
import { stripSmuggled } from './evaluation/injection';
import '@/server/ai/mock-fixtures';

// D-20261214-2: interview follow-up questions that verify, in person, what the candidate wrote. The assessment stays
// unproctored (FR-ATT-07); this is how an employer checks understanding without surveillance.

type Txt = { en?: string; ja?: string };
export interface GuideQuestion { itemIndex: number; itemPrompt: string; quote: string; question: { en: string; ja: string }; lookFor: { en: string; ja: string } }

export async function getInterviewGuide(s: OrgSession, evaluationId: string) {
  const { data, error } = await s.db.from('interview_guides')
    .select('questions, created_at, ai_operations(provider, model, is_mock)').eq('evaluation_id', evaluationId).eq('org_id', s.orgId).maybeSingle();
  if (error) throw mapDbError(error);
  if (!data) return null;
  const op = data.ai_operations as unknown as { provider: string; model: string | null; is_mock: boolean } | null;
  return { questions: data.questions as unknown as GuideQuestion[], createdAt: data.created_at, source: op };
}

export async function draftInterviewGuide(s: OrgSession, evaluationId: string) {
  const ctx = await loadEvaluationContext(evaluationId);
  if (ctx.evaluation.org_id !== s.orgId) throw new ApiError('NOT_FOUND');
  if (!['completed', 'partial'].includes(ctx.evaluation.status)) throw new ApiError('INVALID_STATE');
  const sectionOrd = new Map(ctx.sections.map((x) => [x.id, x.ord]));
  const answers = new Map(ctx.responses.map((r) => [r.item_id, (r.text_value ?? '').trim()]));
  const keyOf = new Map(ctx.competencies.map((c) => [c.id, c.key]));
  const text = ctx.items
    .filter((i) => (i.type === 'short_text' || i.type === 'long_text') && answers.get(i.id))
    .sort((a, b) => (sectionOrd.get(a.section_id) ?? 0) - (sectionOrd.get(b.section_id) ?? 0) || a.ord - b.ord);
  if (!text.length) throw new ApiError('INVALID_STATE', 'no written answers');
  const prompts = text.map((i) => { const p = i.prompt as Txt; return (p.en ?? p.ja ?? '').slice(0, 4000); });
  const input: InterviewGuideInput = {
    items: text.slice(0, 20).map((i, index) => ({
      index, prompt: prompts[index]!, competency: keyOf.get(i.competency_id) ?? 'competency',
      // Same treatment as scoring: no smuggled characters and no contact details reach the model.
      answer: minimizeAnswer(stripSmuggled(answers.get(i.id)!).clean).slice(0, 2500),
    })),
  };
  await enforceRateLimit('aiOrg', s.orgId);
  const op = await enqueueOperation(interviewGuideModule, input, {
    orgId: s.orgId, actorId: s.userId, subjectType: 'evaluation', subjectId: evaluationId, exemplarSetId: null, correlationId: `ig_${evaluationId}`,
  });
  if (!op) throw new ApiError('CONFLICT');
  const res = await executeOperation(op.id, interviewGuideModule, input, []);
  if (!res.ok) throw new ApiError(res.errorCode === 'AI_BUDGET_EXCEEDED' ? 'AI_BUDGET_EXCEEDED' : res.errorCode === 'AI_OUTPUT_INVALID' ? 'AI_OUTPUT_INVALID' : 'AI_UNAVAILABLE');
  const questions: GuideQuestion[] = res.output.questions.map((q) => ({ ...q, itemPrompt: prompts[q.itemIndex]!.slice(0, 200) }));
  await saveInterviewGuide({ evaluationId, orgId: s.orgId, questions: questions as unknown as Json, operationId: op.id, createdBy: s.userId });
  await updateOperation(op.id, { status: 'succeeded', stage: 'done', finished_at: new Date().toISOString() });
  return getInterviewGuide(s, evaluationId);
}
