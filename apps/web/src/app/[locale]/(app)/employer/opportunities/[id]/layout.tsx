import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { requireOrgMember } from '@/server/authz';
import { ApiError } from '@/server/http';
import { guardPage } from '@/server/guards';
import { getOpportunity } from '@/server/services/opportunities';
import { Chip, PageHeader } from '@/components/ui/primitives';
import { StepBar } from '@/components/employer/step-bar';

const ORDER = ['draft', 'requirements_review', 'requirements_approved', 'assessment_draft', 'published', 'closed'];

export default async function OpportunityLayout({ children, params }: Readonly<{ children: React.ReactNode; params: Promise<{ id: string }> }>) {
  await guardPage('employer');
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const s = await requireOrgMember();
  const opp = await getOpportunity(s, id).catch((e) => { if (e instanceof ApiError) notFound(); throw e; });
  const t = await getTranslations('employer');
  const at = ORDER.indexOf(opp.status);
  const steps = [
    { key: 'description', href: `/employer/opportunities/${id}`, reachable: true, done: at >= 1 },
    { key: 'requirements', href: `/employer/opportunities/${id}/requirements`, reachable: true, done: at >= 2 },
    { key: 'assessment', href: `/employer/opportunities/${id}/assessment`, reachable: at >= 2, done: at >= 4 },
    { key: 'share', href: `/employer/opportunities/${id}/share`, reachable: at >= 4, done: false },
    { key: 'applicants', href: `/employer/opportunities/${id}/applicants`, reachable: at >= 4, done: false },
  ];
  return (
    <>
      <PageHeader title={opp.title} backHref="/employer" backLabel={t('backToList')}
        actions={<Chip tone={opp.status === 'published' ? 'positive' : opp.status === 'requirements_review' ? 'caution' : 'neutral'}>{t(`status.${opp.status}` as never)}</Chip>} />
      <StepBar steps={steps.map((x) => ({ ...x, label: t(`steps.${x.key}` as never) }))} label={t('stepsLabel')} />
      {children}
    </>
  );
}
