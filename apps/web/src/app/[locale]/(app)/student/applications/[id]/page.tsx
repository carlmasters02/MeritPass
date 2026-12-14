import { notFound } from 'next/navigation';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { guardPage } from '@/server/guards';
import { myApplication } from '@/server/services/portal';
import { PageHeader } from '@/components/ui/primitives';
import { ApplicationHub } from '@/components/student/application-hub';

type Txt = { en?: string; ja?: string } | null;

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await guardPage('student');
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const app = await myApplication(session, id);
  if (!app) notFound();
  const [t, locale, fmt, { data: identity }, { data: released }] = await Promise.all([
    getTranslations('student'), getLocale(), getFormatter(),
    session.db.from('identity_records').select('legal_name, preferred_name').eq('user_id', session.userId).maybeSingle(),
    app.attempt ? session.db.from('evaluations').select('id').eq('attempt_id', app.attempt.id).not('human_review_completed_at', 'is', null).limit(1).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const pick = (x: Txt) => (x ? (locale === 'ja' ? x.ja ?? x.en : x.en ?? x.ja) ?? '' : '');
  const orgName = locale === 'ja' && app.opportunity.org.nameJa ? app.opportunity.org.nameJa : app.opportunity.org.name;
  return (
    <>
      <PageHeader title={app.opportunity.title} backHref="/student" backLabel={t('hub.back')} meta={orgName} />
      <ApplicationHub data={{
        id: app.id, status: app.status, motivation: app.motivation ?? '', consents: app.consents,
        submittedAt: app.submittedAt ? fmt.dateTime(new Date(app.submittedAt), { dateStyle: 'medium', timeStyle: 'short' }) : null,
        identity: identity ? { legalName: identity.legal_name, preferredName: identity.preferred_name } : null,
        attempt: app.attempt ? { id: app.attempt.id, status: app.attempt.status } : null,
        assessment: app.assessment ? {
          minutes: app.assessment.timeLimitMinutes, accommodationPct: app.timeAccommodationPct,
          instructions: pick(app.assessment.instructions as Txt), resources: pick(app.assessment.permittedResources as Txt), language: pick(app.assessment.languageAccommodations as Txt),
          aiToolsPolicy: app.assessment.aiToolsPolicy,
        } : null,
        released: !!released,
      }} />
    </>
  );
}
