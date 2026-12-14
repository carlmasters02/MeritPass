import 'server-only';
import { env } from '@/server/env';
import { log } from '@/server/log';
import { responseEvaluationModule, responseEvaluationSecondModule, type ResponseEvaluationInput } from '@/server/ai/prompts/response-evaluation';
import { enqueueOperation, executeOperation } from '@/server/ai/run-operation';
import { updateOperation } from '@/server/privileged/ai-operations';
import { loadEvaluationContext, markEvaluation, storeEvaluation } from '@/server/privileged/store';
import { aggregate, combinePasses, languagePolicyMismatch, scoreChoice, verifyQuotes, type ScoreRow } from './scoring';
import { looksLikeInjection, stripSmuggled } from './injection';
import { minimizeAnswer } from '@/server/ai/minimize';
import '@/server/ai/mock-fixtures';

type Txt = { en?: string; ja?: string };
type Ctx = Awaited<ReturnType<typeof loadEvaluationContext>>;

const shown = (t: Txt | null | undefined, policy: string) =>
  !t ? '' : policy === 'required:ja' ? (t.ja ?? t.en ?? '') : [t.en, t.ja].filter(Boolean).join('\n');

async function runPass(ctx: Ctx, responseRowKey: string, input: ResponseEvaluationInput) {
  const promptModule = input.variant === 'A' ? responseEvaluationModule : responseEvaluationSecondModule;
  const op = await enqueueOperation(promptModule, input, {
    orgId: ctx.evaluation.org_id, actorId: null, subjectType: 'evaluation', subjectId: responseRowKey,
    exemplarSetId: null, correlationId: `eval_${ctx.evaluation.id}`,
  });
  if (!op) return null;
  const res = await executeOperation(op.id, promptModule, input, []);
  if (res.ok) await updateOperation(op.id, { status: 'succeeded', stage: 'done', finished_at: new Date().toISOString() });
  return res.ok ? res.output : null;
}

async function pool<T>(items: T[], limit: number, fn: (t: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(limit, queue.length) }, async () => {
    for (let x = queue.shift(); x !== undefined; x = queue.shift()) await fn(x);
  }));
}

/** §23.6 pipeline: choice scoring (code) → two independent AI passes per text item (A, then B on the second-rater
 * model; neither sees the other's output) → quote verification → agreement →
 * deterministic aggregation → flags. Partial results are stored with ai_unavailable flags (FR-EVL-07). */
export async function runEvaluation(evaluationId: string) {
  const ctx = await loadEvaluationContext(evaluationId);
  if (!['queued', 'running'].includes(ctx.evaluation.status)) return;
  await markEvaluation(evaluationId, 'running');
  const scores: ScoreRow[] = [];
  const rationale = new Map<string, unknown>();
  const quotes = new Map<string, string[]>();
  const reasons = new Set<string>();
  const responses = new Map(ctx.responses.map((r) => [r.item_id, r]));
  const sections = new Map(ctx.sections.map((s) => [s.id, s]));
  let aiFailed = false;

  for (const item of ctx.items.filter((i) => i.type === 'single_choice' || i.type === 'multi_choice')) {
    const key = (item.assessment_item_keys as unknown as { correct_option_ids: string[] } | null)?.correct_option_ids ?? [];
    const ratio = scoreChoice(item.type, key, responses.get(item.id)?.selected_option_ids);
    scores.push({ itemId: item.id, criterionId: null, source: 'deterministic', score: Math.round(ratio * item.points * 100) / 100, maxScore: item.points, flags: [] });
  }

  const textItems = ctx.items.filter((i) => i.type === 'short_text' || i.type === 'long_text');
  await pool(textItems, 4, async (item) => {
    const criteria = (item.rubric_criteria as unknown as { id: string; key: string; description: Txt; levels: { score: number; descriptor: Txt }[]; max_score: number }[]) ?? [];
    const raw = (responses.get(item.id)?.text_value ?? '').trim();
    // Invisible "smuggled" characters never reach a model, nor do contact details (§19.5); quotes are verified against
    // the same text that was sent.
    const { clean, count: smuggled } = stripSmuggled(raw);
    const text = minimizeAnswer(clean);
    if (!text) {
      reasons.add('blank_responses');
      for (const c of criteria) scores.push({ itemId: item.id, criterionId: c.id, source: 'ai', score: 0, maxScore: c.max_score, runScores: null, flags: [] });
      return;
    }
    const section = sections.get(item.section_id);
    const base: Omit<ResponseEvaluationInput, 'variant'> = {
      itemPrompt: shown(item.prompt as Txt, item.response_language_policy),
      stimulus: section?.stimulus ? shown(section.stimulus as Txt, item.response_language_policy).slice(0, 8000) : null,
      responseLanguagePolicy: item.response_language_policy as ResponseEvaluationInput['responseLanguagePolicy'],
      criteria: criteria.map((c) => ({ key: c.key, description: c.description, levels: c.levels })), response: text,
    };
    const subject = responses.get(item.id)!.id; // one active op per response row (passes run sequentially)
    const a = await runPass(ctx, subject, { ...base, variant: 'A' });
    const b = a ? await runPass(ctx, subject, { ...base, variant: 'B' }) : null;
    // Any one layer is enough to flag: hidden characters, the pattern check, or either model's own signal.
    const injection = smuggled > 0 || looksLikeInjection(raw) || !!a?.possibleInstructionToScorer || !!b?.possibleInstructionToScorer;
    const mismatch = languagePolicyMismatch(item.response_language_policy, text);
    if (injection) reasons.add('possible_injection');
    if (mismatch) reasons.add('language_policy_mismatch');
    for (const c of criteria) {
      const ra = a?.criteria.find((x) => x.key === c.key);
      const rb = b?.criteria.find((x) => x.key === c.key);
      const flags: string[] = [];
      if (!ra) {
        aiFailed = true; reasons.add('ai_unavailable');
        scores.push({ itemId: item.id, criterionId: c.id, source: 'ai', score: 0, maxScore: c.max_score, runScores: null, flags: ['ai_unavailable'] });
        continue;
      }
      const { score, disagree } = combinePasses(ra.level, rb ? rb.level : null);
      if (disagree) { flags.push('scorer_disagreement'); reasons.add('scorer_disagreement'); }
      if (!rb) { flags.push('ai_unavailable'); reasons.add('ai_unavailable'); aiFailed = true; }
      const q = verifyQuotes(text, [...ra.evidenceQuotes, ...(rb?.evidenceQuotes ?? [])]);
      // A level above 0 must rest on the candidate's own words: no verified quote (invented or none at all) → human check.
      if (score > 0 && q.kept.length === 0) { flags.push('quote_unverified'); reasons.add('quote_unverified'); }
      if (injection) flags.push('possible_injection');
      if (mismatch) flags.push('language_policy_mismatch');
      const k = `${item.id}:${c.id}`;
      quotes.set(k, [...new Set(q.kept)].slice(0, 3));
      rationale.set(k, ra.rationale);
      scores.push({ itemId: item.id, criterionId: c.id, source: 'ai', score, maxScore: c.max_score, runScores: rb ? [ra.level, rb.level] : [ra.level], flags });
    }
  });

  const itemsMeta = ctx.items.map((i) => ({
    id: i.id, competencyId: i.competency_id, points: i.points, type: i.type,
    blank: i.type.endsWith('_text') ? !(responses.get(i.id)?.text_value ?? '').trim() : !(responses.get(i.id)?.selected_option_ids ?? []).length,
  }));
  const compIds = [...new Set(ctx.items.map((i) => i.competency_id))];
  const results = aggregate(compIds, itemsMeta, scores);
  const anyFlags = scores.some((s) => s.flags.length > 0);
  await storeEvaluation(evaluationId, {
    status: aiFailed ? 'partial' : 'completed', needsReview: anyFlags || reasons.size > 0, reasons: [...reasons],
    promptVersion: responseEvaluationModule.version, model: evaluationModels(),
    scores: scores.map((s) => ({
      ...s, evidenceQuotes: quotes.get(`${s.itemId}:${s.criterionId}`) ?? [], rationale: rationale.get(`${s.itemId}:${s.criterionId}`) ?? null,
    })),
    results,
  });
  log.info({ evaluationId, status: aiFailed ? 'partial' : 'completed', reasons: [...reasons] }, 'evaluation stored');
}

/** Both raters, e.g. "google/gemma-4-31b-it + deepseek-ai/…" (one name when both passes use the same model). */
function evaluationModels() {
  const e = env();
  const names = [...new Set([e.AI_MODEL_EVALUATION, e.AI_MODEL_EVALUATION_SECOND])].join(' + ');
  return e.AI_PROVIDER === 'aiand' ? names : `mock:${names}`;
}

export async function runEvaluationSafe(evaluationId: string) {
  try {
    await runEvaluation(evaluationId);
  } catch (err) {
    log.error({ evaluationId, err: err instanceof Error ? err.message.slice(0, 200) : 'unknown' }, 'evaluation failed');
    await markEvaluation(evaluationId, 'failed', ['ai_unavailable']).catch(() => {});
  }
}
