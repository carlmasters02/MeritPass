import { getTranslations } from 'next-intl/server';
import { guardPage } from '@/server/guards';

export default async function StudentDashboard() {
  const session = await guardPage('student');
  const t = await getTranslations('dashboard');
  const { data: apps } = await session.db.from('applications').select('id, status, opportunity_id, updated_at').order('updated_at', { ascending: false });
  return (
    <section className="space-y-4">
      <h1 className="text-[28px] font-semibold text-ink-900">{t('studentTitle')}</h1>
      {!apps?.length ? <p className="text-muted">{t('studentEmpty')}</p> : (
        <ul className="space-y-2">{apps.map((a) => <li key={a.id}>{a.status}</li>)}</ul>
      )}
    </section>
  );
}
