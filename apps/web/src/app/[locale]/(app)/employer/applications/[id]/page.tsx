import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { requireOrgMember } from '@/server/authz';
import { ApiError } from '@/server/http';
import { guardPage } from '@/server/guards';
import { getApplicantReview } from '@/server/services/review';
import { PageHeader } from '@/components/ui/primitives';
import { ReviewWorkspace, type ReviewDTO } from '@/components/review/review-workspace';
import { InterviewGuide, type GuideDTO } from '@/components/review/interview-guide';
import { getInterviewGuide } from '@/server/services/interview-guide';

type Txt = { en?: string; ja?: string };

export default async function ApplicantReviewPage({ params }: { params: Promise<{ id: string }> }) {
  await guardPage('employer');
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const s = await requireOrgMember();
  const r = await getApplicantReview(s, id).catch((e) => { if (e instanceof ApiError) notFound(); throw e; });
  const [t, locale] = await Promise.all([getTranslations('review'), getLocale()]);
  const ev = r.evaluation as { id: string; status: string } | null;
  const evaluationId = ev?.id ?? null;
  const evaluationStatus = ev?.status ?? null;
  const guide = evaluationId ? await getInterviewGuide(s, evaluationId) : null;
  const pick = (x: Txt | null | undefined) => (x ? (locale === 'ja' ? x.ja ?? x.en : x.en ?? x.ja) ?? '' : '');
  const app = r.application as unknown as {
    id: string; status: string; submitted_at: string | null; motivation: string | null; time_accommodation_pct: number; opportunity_id: string;
    identity_snapshot: { legalName: string; preferredName?: string | null; isMononym?: boolean; representations?: { kind: string; value: string }[] } | null;
    details_snapshot: { headline?: string | null; skills?: string[]; languages?: { languageCode: string; selfLevel: string; certificateName?: string | null; certificateLevel?: string | null }[] } | null;
    opportunities: { title: string } | null;
  };
  type Comp = {
    competency_id: string; level: ReviewDTO['competencies'][number]['level']; confidence: 'high' | 'medium' | 'low'; has_override: boolean; evidenceViewed: boolean;
    competencies: { key: string; name: Txt; description: Txt; type: string; is_essential: boolean; weight: number; required_language: string | null };
    review: { outcome: string; note: string | null } | null;
    items: {
      id: string; type: string; prompt: Txt; options: { id: string; text: Txt }[] | null; response_language_policy: string; sectionTitle: Txt | null;
      assessment_item_keys: { correct_option_ids: string[] } | null;
      rubric_criteria: { id: string; key: string; description: Txt; levels: { score: number; descriptor: Txt }[]; max_score: number }[];
      response: { selected_option_ids: string[] | null; text_value: string | null } | null;
      scores: { id: string; criterion_id: string | null; source: string; score: number; max_score: number; run_scores: number[] | null; evidence_quotes: string[]; rationale: Txt | null; flags: string[]; superseded_by: string | null; override_reason: string | null; confirmed_at: string | null; confirm_reason_code: string | null }[];
    }[];
  };
  const comps = (r.competencies as Comp[]).sort((a, b) => Number(b.competencies.is_essential) - Number(a.competencies.is_essential) || b.competencies.weight - a.competencies.weight);
  const prov = r.aiProvenance[0];
  // Scoring uses two raters; name every live model so the second rater is visible too.
  const liveModels = [...new Set(r.aiProvenance.filter((p) => p.provider === 'aiand').map((p) => p.model).filter(Boolean))].join(' + ') || null;
  const dto: ReviewDTO = {
    applicationId: app.id,
    status: app.status,
    legalName: app.identity_snapshot?.legalName ?? '',
    preferredName: app.identity_snapshot?.preferredName ?? null,
    representations: app.identity_snapshot?.representations ?? [],
    opportunityTitle: app.opportunities?.title ?? '',
    submittedAt: app.submitted_at,
    motivation: app.motivation,
    headline: app.details_snapshot?.headline ?? null,
    skills: app.details_snapshot?.skills ?? [],
    languages: app.details_snapshot?.languages ?? [],
    accommodationPct: app.time_accommodation_pct,
    attempt: r.attempt ? { status: r.attempt.status, startedAt: r.attempt.started_at, submittedAt: r.attempt.submitted_at } : null,
    evaluation: r.evaluation ? {
      id: r.evaluation.id, status: r.evaluation.status, reviewReasons: r.evaluation.review_reasons, completedAt: r.evaluation.human_review_completed_at,
      summary: r.evaluation.human_review_summary,
    } : null,
    provenance: !prov ? null : prov.provider === 'aiand' ? { kind: 'live', model: liveModels } : prov.provider === 'recorded' ? { kind: 'recorded' } : { kind: 'mock' },
    remaining: r.remaining,
    reviewRequests: r.reviewRequests.map((q) => ({ id: q.id, reason: q.reason, status: q.status })),
    competencies: comps.map((c) => ({
      id: c.competency_id, name: pick(c.competencies.name), description: pick(c.competencies.description), essential: c.competencies.is_essential,
      weight: c.competencies.weight, level: c.level, confidence: c.confidence, evidenceViewed: c.evidenceViewed, hasOverride: c.has_override,
      review: c.review ? { outcome: c.review.outcome, note: c.review.note } : null,
      items: c.items.map((i) => {
        const key = i.assessment_item_keys?.correct_option_ids ?? [];
        const current = i.scores.filter((x) => !x.superseded_by);
        return {
          id: i.id, type: i.type, section: pick(i.sectionTitle), prompt: i.response_language_policy === 'required:ja' ? i.prompt.ja ?? pick(i.prompt) : pick(i.prompt),
          promptNote: i.response_language_policy === 'required:ja' && locale !== 'ja' ? i.prompt.en ?? null : null,
          policy: i.response_language_policy,
          answerText: i.response?.text_value ?? null,
          options: i.options?.map((o) => ({ id: o.id, text: pick(o.text), selected: !!i.response?.selected_option_ids?.includes(o.id), correct: key.includes(o.id) })) ?? null,
          criteria: current.map((sc) => {
            const crit = i.rubric_criteria.find((rc) => rc.id === sc.criterion_id);
            const original = sc.source === 'human_override' ? i.scores.find((x) => x.superseded_by === sc.id) : null;
            return {
              scoreId: sc.id, source: sc.source as 'deterministic' | 'ai' | 'human_override', label: crit ? pick(crit.description) : null,
              score: Number(sc.score), max: Number(sc.max_score), runs: sc.run_scores?.map(Number) ?? null,
              quotes: sc.evidence_quotes ?? [], rationale: pick(sc.rationale), flags: sc.flags, confirmed: !!sc.confirmed_at,
              overrideReason: sc.override_reason, originalScore: original ? Number(original.score) : null,
              descriptor: crit ? pick(crit.levels.find((l) => l.score === Math.round(Number(sc.score)))?.descriptor) : null,
            };
          }),
        };
      }),
    })),
  };
  return (
    <>
      <PageHeader title={t('title')} backHref={`/employer/opportunities/${app.opportunity_id}/applicants`} backLabel={t('back')} />
      <ReviewWorkspace data={dto} />
      {evaluationId && ['completed', 'partial'].includes(evaluationStatus ?? '') && <InterviewGuide evaluationId={evaluationId} initial={guide as GuideDTO | null} />}
    </>
  );
}
