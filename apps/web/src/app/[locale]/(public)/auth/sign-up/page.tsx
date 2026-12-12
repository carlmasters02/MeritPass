import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Card } from '@/components/ui/primitives';
import { SignUpForm } from '@/components/forms/sign-up-form';

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ type?: string; next?: string }> }) {
  const { type, next } = await searchParams;
  const [t, tc] = await Promise.all([getTranslations('auth'), getTranslations('common')]);
  return (
    <div className="mx-auto max-w-md pt-6">
      <Card className="space-y-6 p-6 outline-ink sm:p-8">
        <h1 className="text-xl font-extrabold tracking-[-0.015em]">{t('signUpTitle')}</h1>
        <SignUpForm initialType={type === 'employer' ? 'employer' : 'student'} />
        <p className="text-sm text-text">{t('haveAccount')} <Link href={`/auth/sign-in${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-semibold text-primary-strong underline">{tc('signIn')}</Link></p>
      </Card>
    </div>
  );
}
