import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { SignInForm } from '@/components/forms/sign-in-form';

export default async function SignInPage() {
  const t = await getTranslations('auth');
  const tc = await getTranslations('common');
  return (
    <section className="space-y-6">
      <h1 className="text-[28px] font-semibold text-ink-900">{t('signInTitle')}</h1>
      <SignInForm />
      <p>{t('noAccount')} <Link href="/auth/sign-up" className="text-primary underline">{tc('signUp')}</Link></p>
    </section>
  );
}
