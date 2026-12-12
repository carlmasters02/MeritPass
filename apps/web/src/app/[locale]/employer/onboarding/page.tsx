import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { getMyOrg } from '@/server/authz';
import { guardPage } from '@/server/guards';
import { CreateOrgForm } from '@/components/forms/create-org-form';

export default async function Onboarding() {
  const session = await guardPage('employer');
  if (await getMyOrg(session)) redirect({ href: '/employer', locale: await getLocale() });
  const t = await getTranslations('org');
  return (
    <section className="space-y-4">
      <h1 className="text-[28px] font-semibold text-ink-900">{t('createTitle')}</h1>
      <p>{t('createBody')}</p>
      <CreateOrgForm />
    </section>
  );
}
