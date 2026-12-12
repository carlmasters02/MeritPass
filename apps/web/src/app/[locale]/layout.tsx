import type { Metadata } from 'next';
import { Be_Vietnam_Pro, Urbanist, Zen_Kaku_Gothic_New } from 'next/font/google';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { routing } from '@/i18n/routing';
import '@/styles/globals.css';

// Urbanist: geometric, single-story "a" — closest open match to the reference lettering (docs/design-system.md).
const urbanist = Urbanist({ subsets: ['latin', 'latin-ext'], weight: ['400', '500', '600', '700', '800'], variable: '--font-urbanist', display: 'swap' });
// Zen Kaku Gothic New: Japanese companion (kana/kanji); CJK fonts are large, so not preloaded.
const zenKaku = Zen_Kaku_Gothic_New({ weight: ['400', '500', '700'], subsets: ['latin'], variable: '--font-zen-kaku', display: 'swap', preload: false });

// Vietnamese needs stacked diacritics Urbanist lacks; Be Vietnam Pro is a close geometric companion (lang=vi only).
const beVietnam = Be_Vietnam_Pro({ weight: ['400', '500', '600', '700', '800'], subsets: ['vietnamese', 'latin'], variable: '--font-be-vietnam', display: 'swap', preload: false });

export const metadata: Metadata = { title: { default: 'meritPass', template: '%s · meritPass' }, description: 'Evidence of ability, not proxies.' };

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: 'common' });
  return (
    <html lang={locale} className={`${urbanist.variable} ${zenKaku.variable} ${beVietnam.variable}`}>
      <body className="min-h-dvh bg-paper text-text">
        <a href="#main" className="skip-link">{t('skipToContent')}</a>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
