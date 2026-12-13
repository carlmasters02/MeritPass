import { getLocale, getTranslations } from 'next-intl/server';
import { Info } from 'lucide-react';
import { isEmployerLocale } from '@/i18n/routing';
import { Link } from '@/i18n/navigation';
import { Card } from '@/components/ui/primitives';
import { SignInForm } from '@/components/forms/sign-in-form';

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const [t, tc, tm, locale] = await Promise.all([getTranslations('auth'), getTranslations('common'), getTranslations('langMenu'), getLocale()]);
  return (
    <div className="mx-auto max-w-md pt-6">
      <Card className="space-y-6 p-6 outline-ink sm:p-8">
        <h1 className="text-xl font-extrabold tracking-[-0.015em]">{t('signInTitle')}</h1>
        <SignInForm next={next} />
        {!isEmployerLocale(locale) && (
          <p className="flex gap-2 rounded-control border border-primary-tint bg-primary-wash p-3 text-xs text-text">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-primary-strong" />{tm('employerNote')}
          </p>
        )}
        <p className="text-sm text-text">{t('noAccount')} <Link href={`/auth/sign-up${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-semibold text-primary-strong underline">{tc('signUp')}</Link></p>
      </Card>
    </div>
  );
}
