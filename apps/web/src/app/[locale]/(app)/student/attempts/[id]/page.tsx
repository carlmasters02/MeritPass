import { notFound } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { guardPage } from '@/server/guards';
import { myAttempt } from '@/server/services/portal';
import { AssessmentPlayer } from '@/components/student/assessment-player';

type Txt = { en?: string; ja?: string } | null;

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await guardPage('student');
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [v, locale] = await Promise.all([myAttempt(session, id), getLocale()]);
  if (!v) notFound();
  // Assessment content exists in EN and JA; other UI languages read the English text (Japanese-required items stay Japanese).
  const pick = (x: Txt) => (x ? (locale === 'ja' ? x.ja ?? x.en : x.en ?? x.ja) ?? '' : '');
  return (
    <AssessmentPlayer data={{
      attemptId: v.attemptId, applicationId: v.applicationId, status: v.status, remainingSeconds: v.remainingSeconds,
      instructions: pick(v.instructions as Txt), resources: pick(v.permittedResources as Txt),
      sections: v.sections.map((s) => ({
        id: s.id, title: pick(s.title), kind: s.stimulusKind, stimulus: pick(s.stimulus),
        items: s.items.map((i) => ({
          id: i.id, type: i.type, prompt: pick(i.prompt), policy: i.responseLanguagePolicy, maxChars: i.maxChars,
          competency: pick(i.competencyName), options: i.options?.map((o) => ({ id: o.id, text: pick(o.text) })) ?? null,
        })),
      })),
      responses: Object.fromEntries(Object.entries(v.responses).map(([k, r]) => [k, { revision: r.revision, selected: r.selectedOptionIds ?? [], text: r.textValue ?? '' }])),
    }} />
  );
}
