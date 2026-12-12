import { getTranslations } from 'next-intl/server';
import { guardPage } from '@/server/guards';
import { PageHeader } from '@/components/ui/primitives';
import { DemoReset } from '@/components/admin/demo-reset';

export default async function DemoPage() {
  await guardPage('admin');
  const t = await getTranslations('admin');
  return (<><PageHeader title={t('demoTitle')} meta={t('demoSubtitle')} /><DemoReset enabled={process.env.NEXT_PUBLIC_DEMO_MODE === 'true'} /></>);
}
