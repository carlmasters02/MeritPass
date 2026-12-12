import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

export default async function Landing() {
  const t = await getTranslations('landing');
  return (
    <section className="max-w-2xl space-y-4">
      <h1 className="text-[28px] font-semibold leading-tight text-ink-900">{t('headline')}</h1>
      <p>{t('body')}</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/auth/sign-up?type=student" className="rounded-[var(--mp-radius-md)] bg-primary px-4 py-2 text-white hover:bg-primary-hover">
          {t('forStudents')}
        </Link>
        <Link href="/auth/sign-up?type=employer" className="rounded-[var(--mp-radius-md)] border border-border-strong px-4 py-2 text-ink-900">
          {t('forEmployers')}
        </Link>
      </div>
    </section>
  );
}
