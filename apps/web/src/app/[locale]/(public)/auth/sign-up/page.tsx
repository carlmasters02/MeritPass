import { getLocale, getTranslations } from 'next-intl/server';
import { Info } from 'lucide-react';
import { isEmployerLocale } from '@/i18n/routing';
import { Link } from '@/i18n/navigation';
import { Card } from '@/components/ui/primitives';
import { SignUpForm } from '@/components/forms/sign-up-form';

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ type?: string; next?: string }> }) {
  const { type, next } = await searchParams;
  const [t, tc, tm, tl, locale] = await Promise.all([getTranslations('auth'), getTranslations('common'), getTranslations('langMenu'), getTranslations('legal'), getLocale()]);
  // Opens in a new tab so what was typed in the form is kept.
  const doc = (slug: 'terms' | 'privacy') => function DocLink(chunks: React.ReactNode) {
    return <Link href={`/legal/${slug}`} target="_blank" className="font-semibold text-primary-strong underline underline-offset-2">{chunks}<span className="sr-only"> {tl('newTab')}</span></Link>;
  };
  return (
    <div className="mx-auto max-w-md pt-6">
      <Card className="space-y-6 p-6 outline-ink sm:p-8">
        <h1 className="text-xl font-extrabold tracking-[-0.015em]">{t('signUpTitle')}</h1>
        <SignUpForm initialType={type === 'employer' ? 'employer' : 'student'} />
        <p className="text-xs text-muted">{tl.rich('signUpNotice', { terms: doc('terms'), privacy: doc('privacy') })}</p>
        {!isEmployerLocale(locale) && (
          <p className="flex gap-2 rounded-control border border-primary-tint bg-primary-wash p-3 text-xs text-text">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-primary-strong" />{tm('employerNote')}
          </p>
        )}
        <p className="text-sm text-text">{t('haveAccount')} <Link href={`/auth/sign-in${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-semibold text-primary-strong underline">{tc('signIn')}</Link></p>
      </Card>
    </div>
  );
}
