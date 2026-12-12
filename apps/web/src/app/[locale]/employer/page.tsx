import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { getMyOrg } from '@/server/authz';
import { guardPage } from '@/server/guards';

export default async function EmployerDashboard() {
  const session = await guardPage('employer');
  const org = await getMyOrg(session);
  if (!org) redirect({ href: '/employer/onboarding', locale: await getLocale() });
  const t = await getTranslations('dashboard');
  const { data: opps } = await session.db.from('opportunities').select('id, title, status').eq('org_id', org!.orgId).order('created_at', { ascending: false });
  return (
    <section className="space-y-4">
      <h1 className="text-[28px] font-semibold text-ink-900">{t('employerTitle')}</h1>
      {!opps?.length ? <p className="text-muted">{t('employerEmpty')}</p> : (
        <ul className="space-y-2">{opps.map((o) => <li key={o.id}>{o.title} — {o.status}</li>)}</ul>
      )}
    </section>
  );
}
