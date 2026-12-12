import { getTranslations } from 'next-intl/server';
import { guardPage } from '@/server/guards';
import { requireOrgMember } from '@/server/authz';
import { PageHeader } from '@/components/ui/primitives';
import { NewOpportunityForm } from '@/components/employer/new-opportunity-form';

// Step 1: the employer imports the job description they already use.
export default async function NewOpportunityPage() {
  await guardPage('employer');
  await requireOrgMember();
  const t = await getTranslations('newOpp');
  return (
    <>
      <PageHeader title={t('title')} backHref="/employer" backLabel={t('back')} meta={t('subtitle')} />
      <NewOpportunityForm />
    </>
  );
}
