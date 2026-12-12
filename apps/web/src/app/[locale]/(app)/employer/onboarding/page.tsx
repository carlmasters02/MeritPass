import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { getMyOrg } from '@/server/authz';
import { guardPage } from '@/server/guards';
import { Card } from '@/components/ui/primitives';
import { CreateOrgForm } from '@/components/forms/create-org-form';

export default async function Onboarding() {
  const session = await guardPage('employer');
  if (await getMyOrg(session)) redirect({ href: '/employer', locale: await getLocale() });
  const t = await getTranslations('org');
  return (
    <div className="mx-auto max-w-lg">
      <Card className="space-y-5 p-6 outline-ink sm:p-8">
        <div><h1 className="text-xl font-extrabold tracking-[-0.015em]">{t('createTitle')}</h1><p className="mt-1 text-sm text-text">{t('createBody')}</p></div>
        <CreateOrgForm />
      </Card>
    </div>
  );
}
