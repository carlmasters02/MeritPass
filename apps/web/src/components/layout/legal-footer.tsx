import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { isEmployerLocale } from '@/i18n/routing';
import { DOC_SLUGS } from '@/content/legal';

// Policy links on every screen, the machine-translation notice for the 13 student-only languages, and the demo label.
export async function LegalFooter({ demo = false, className = '' }: { demo?: boolean; className?: string }) {
  const [t, ts, locale] = await Promise.all([getTranslations('legal'), getTranslations('shell'), getLocale()]);
  return (
    <footer className={`mx-auto max-w-[var(--mp-content-max)] space-y-1.5 px-4 pb-6 text-xs text-muted sm:px-8 ${className}`}>
      <nav aria-label={t('nav')}>
        <ul className="flex flex-wrap gap-x-4">
          {DOC_SLUGS.map((s) => <li key={s}><Link href={`/legal/${s}`} className="inline-block py-1 underline-offset-2 hover:text-ink hover:underline">{t(s)}</Link></li>)}
        </ul>
      </nav>
      {!isEmployerLocale(locale) && <p>{t('machineNote')}</p>}
      {demo && <p>{ts('demo')}</p>}
    </footer>
  );
}
