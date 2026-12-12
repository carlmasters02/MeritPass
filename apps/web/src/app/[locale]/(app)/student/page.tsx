import { getFormatter, getTranslations } from 'next-intl/server';
import { ArrowRight, Building2, CircleCheck, Clock, FileText } from 'lucide-react';
import { guardPage } from '@/server/guards';
import { myApplications } from '@/server/services/portal';
import { Card, Chip, LinkButton, PageHeader, Panel } from '@/components/ui/primitives';
import { EmptyState } from '@/components/ui/illustrations';

// Student home: every application with the one next step it needs.
export default async function StudentDashboard() {
  const session = await guardPage('student');
  const [t, fmt, apps, { data: identity }] = await Promise.all([
    getTranslations('student'), getFormatter(), myApplications(session),
    session.db.from('identity_records').select('legal_name').eq('user_id', session.userId).maybeSingle(),
  ]);
  return (
    <>
      <PageHeader title={t('dash.title')} meta={t('dash.subtitle')} />
      {!identity && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 outline-ink">
          <div><p className="font-semibold text-ink">{t('dash.nameTitle')}</p><p className="text-sm text-text">{t('dash.nameBody')}</p></div>
          <LinkButton href="/student/identity" variant="primary">{t('dash.nameCta')}</LinkButton>
        </Card>
      )}
      {apps.length === 0 ? <EmptyState title={t('dash.emptyTitle')} body={t('dash.emptyBody')} /> : (
        <Panel>
          <ul className="space-y-2">
            {apps.map((a) => {
              const attempt = a.attempt as { status: string } | null;
              const next = a.status === 'draft'
                ? attempt?.status === 'in_progress' ? { label: t('dash.next.continueAssessment'), href: `/student/applications/${a.id}`, tone: 'primary' as const }
                  : { label: t('dash.next.continue'), href: `/student/applications/${a.id}`, tone: 'primary' as const }
                : a.resultsReleased ? { label: t('dash.next.results'), href: `/student/applications/${a.id}/results`, tone: 'positive' as const }
                : { label: t('dash.next.view'), href: `/student/applications/${a.id}`, tone: 'neutral' as const };
              return (
                <li key={a.id}>
                  <Card className="flex flex-wrap items-center gap-x-6 gap-y-3">
                    <span className="min-w-0 flex-1 basis-60">
                      <span className="flex items-center gap-1.5 text-xs text-muted"><Building2 aria-hidden className="size-3.5" />{a.org.name}</span>
                      <span className="block font-bold text-ink">{a.title}</span>
                      <span className="text-xs text-muted">{a.submittedAt ? t('dash.submittedOn', { date: fmt.dateTime(new Date(a.submittedAt), { dateStyle: 'medium' }) }) : t('dash.started', { date: fmt.dateTime(new Date(a.updatedAt), { dateStyle: 'medium' }) })}</span>
                    </span>
                    {a.status === 'draft' ? <Chip icon={<FileText aria-hidden className="size-3" />}>{t('status.draft')}</Chip>
                      : a.resultsReleased ? <Chip tone="positive" icon={<CircleCheck aria-hidden className="size-3" />}>{t('dash.resultsReady')}</Chip>
                      : <Chip tone="caution" icon={<Clock aria-hidden className="size-3" />}>{t('dash.inReview')}</Chip>}
                    <LinkButton href={next.href} variant={next.tone === 'neutral' ? 'secondary' : 'primary'} size="sm">{next.label}<ArrowRight aria-hidden className="size-4" /></LinkButton>
                  </Card>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
    </>
  );
}
