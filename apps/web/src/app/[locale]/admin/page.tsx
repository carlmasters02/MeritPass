import { getTranslations } from 'next-intl/server';
import { guardPage } from '@/server/guards';

export default async function AdminPage() {
  await guardPage('admin');
  const t = await getTranslations('dashboard');
  return <h1 className="text-[28px] font-semibold text-ink-900">{t('adminTitle')}</h1>;
}
