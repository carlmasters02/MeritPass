import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Accessibility, ArrowRight, Bot, FileText, ShieldCheck } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { DOC_SLUGS, legalSet } from '@/content/legal';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('legal');
  return { title: t('indexTitle') };
}

const ICONS = { terms: FileText, privacy: ShieldCheck, accessibility: Accessibility, ai: Bot } as const;

export default async function LegalIndexPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations('legal');
  const { set, lang, fallback } = legalSet(locale);
  return (
    <div className="mx-auto max-w-3xl space-y-6 pt-2">
      <header className="space-y-2">
        <h1 className="text-2xl font-extrabold leading-[1.1] tracking-[-0.02em]">{t('indexTitle')}</h1>
        <p className="max-w-[60ch] text-md text-text">{t('indexIntro')}</p>
      </header>
      <ul className="grid gap-3 sm:grid-cols-2">
        {DOC_SLUGS.map((slug) => {
          const Icon = ICONS[slug];
          return (
            <li key={slug}>
              <Link href={`/legal/${slug}`} className="group flex h-full gap-3 rounded-card border border-line bg-paper p-4 transition-[border-color,background-color] hover:border-primary-ring hover:bg-primary-wash sm:p-5">
                <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary-strong" />
                <span className="min-w-0 space-y-1">
                  <span className="flex items-center gap-1.5 font-semibold text-ink">{t(slug)}<ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" /></span>
                  <span lang={fallback ? lang : undefined} className="block text-sm text-text">{set.docs[slug].summary}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p lang={fallback ? lang : undefined} className="max-w-[72ch] text-sm text-muted">{set.status.body}</p>
    </div>
  );
}
