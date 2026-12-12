import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { routing } from '@/i18n/routing';
import { AppHeader } from '@/components/layout/app-header';
import '@/styles/globals.css';

export const metadata: Metadata = { title: 'MeritPass', description: 'Ability beyond barriers.' };

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: 'common' });
  return (
    <html lang={locale}>
      <body className="min-h-screen bg-bg text-text">
        <a href="#main" className="skip-link">{t('skipToContent')}</a>
        <NextIntlClientProvider>
          <AppHeader />
          <main id="main" className="mx-auto max-w-[1200px] px-4 py-8">{children}</main>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
