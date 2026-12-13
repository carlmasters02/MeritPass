import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { ArrowLeft, FileText, Languages } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Notice } from '@/components/ui/primitives';
import { LegalBlock } from '@/components/legal/legal-blocks';
import { LEGAL_UPDATED, LEGAL_VERSION, isDocSlug, legalSet } from '@/content/legal';

type Params = { params: Promise<{ locale: string; doc: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale, doc } = await params;
  if (!isDocSlug(doc)) return {};
  const d = legalSet(locale).set.docs[doc];
  return { title: d.title, description: d.summary };
}

// Terms, privacy, accessibility and AI notices (src/content/legal). EN and JA texts; other locales read English.
export default async function LegalDocPage({ params }: Params) {
  const { locale, doc } = await params;
  if (!isDocSlug(doc)) notFound();
  const [t, format] = await Promise.all([getTranslations('legal'), getFormatter()]);
  const { set, lang, fallback } = legalSet(locale);
  const d = set.docs[doc];
  const docLang = fallback ? lang : undefined;
  const date = format.dateTime(new Date(`${LEGAL_UPDATED}T00:00:00+09:00`), { dateStyle: 'long', timeZone: 'Asia/Tokyo' });
  return (
    <article className="mx-auto max-w-3xl space-y-8 pt-2">
      <header className="space-y-3">
        <Link href="/legal" className="inline-flex items-center gap-1.5 py-1 text-sm font-semibold text-primary-strong underline underline-offset-2">
          <ArrowLeft aria-hidden className="size-4" />{t('allPolicies')}
        </Link>
        <h1 lang={docLang} className="text-2xl font-extrabold leading-[1.1] tracking-[-0.02em]">{d.title}</h1>
        <p lang={docLang} className="max-w-[60ch] text-md text-text">{d.summary}</p>
        <p className="text-sm text-muted">{t('version', { version: LEGAL_VERSION, date })}</p>
      </header>

      {fallback && <Notice icon={<Languages className="size-4" />}>{t('englishOnly')}</Notice>}
      <div lang={docLang}>
        <Notice tone="caution" icon={<FileText className="size-4" />} title={set.status.title}>
          <p>{set.status.body}</p>
          {set.translationNote && <p className="mt-2">{set.translationNote}</p>}
        </Notice>
      </div>

      <nav aria-labelledby="legal-toc" className="rounded-card border border-line bg-paper p-4 sm:p-5">
        <h2 id="legal-toc" className="mb-2 text-sm font-bold text-ink">{t('contents')}</h2>
        <ol lang={docLang} className="grid gap-x-6 gap-y-0.5 text-sm sm:grid-cols-2">
          {d.sections.map((s) => <li key={s.id}><a href={`#${s.id}`} className="inline-block py-1 text-primary-strong underline-offset-2 hover:underline">{s.title}</a></li>)}
        </ol>
      </nav>

      <div lang={docLang} className="space-y-9 leading-relaxed text-text">
        {d.sections.map((s) => (
          <section key={s.id} aria-labelledby={s.id} className="space-y-3">
            <h2 id={s.id} className="scroll-mt-28 text-lg font-bold tracking-[-0.01em] text-ink">{s.title}</h2>
            {s.blocks.map((b, i) => <LegalBlock key={i} block={b} />)}
          </section>
        ))}
      </div>
    </article>
  );
}
