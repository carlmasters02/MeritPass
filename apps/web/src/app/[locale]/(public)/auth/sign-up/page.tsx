import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { SignUpForm } from '@/components/forms/sign-up-form';

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const t = await getTranslations('auth');
  const tc = await getTranslations('common');
  return (
    <section className="space-y-6">
      <h1 className="text-[28px] font-semibold text-ink-900">{t('signUpTitle')}</h1>
      <SignUpForm initialType={type === 'employer' ? 'employer' : 'student'} />
      <p>{t('haveAccount')} <Link href="/auth/sign-in" className="text-primary underline">{tc('signIn')}</Link></p>
    </section>
  );
}
