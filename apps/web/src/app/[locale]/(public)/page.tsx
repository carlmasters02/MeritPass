import { getTranslations } from 'next-intl/server';
import { ArrowRight, Building2, GraduationCap, Quote } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Card, Panel } from '@/components/ui/primitives';
import { StampDoodle } from '@/components/ui/illustrations';

// Landing: two doors. Students start in their own language; employers start in Japanese (founder direction).
export default async function Landing() {
  const t = await getTranslations('landing');
  return (
    <div className="space-y-10 pt-6">
      <section className="grid items-center gap-8 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <h1 className="max-w-[16ch] text-[clamp(2.25rem,5vw,3.5rem)] font-extrabold leading-[1.05] tracking-[-0.03em]">{t('headline')}</h1>
          <p className="max-w-[56ch] text-md text-text">{t('body')}</p>
        </div>
        <StampDoodle className="mx-auto h-56 w-auto" />
      </section>
      <section className="grid gap-4 md:grid-cols-2" aria-label={t('doors')}>
        <Link href="/auth/sign-up?type=student" className="group block rounded-panel bg-paper p-6 outline-ink stamp stamp-press">
          <GraduationCap aria-hidden className="size-7 text-primary-strong" />
          <h2 className="mt-3 text-lg font-bold">{t('forStudents')}</h2>
          <p className="mt-1 text-sm text-text">{t('studentsBody')}</p>
          <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-ink">{t('studentsCta')}<ArrowRight aria-hidden className="size-4" /></span>
        </Link>
        <Link href="/auth/sign-up?type=employer" locale="ja" lang="ja" className="group block rounded-panel bg-primary p-6 text-on-primary outline-ink stamp stamp-press">
          <Building2 aria-hidden className="size-7" />
          <h2 className="mt-3 text-lg font-bold text-on-primary">{t('forEmployers')}</h2>
          <p className="mt-1 text-sm">{t('employersBody')}</p>
          <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold">{t('employersCta')}<ArrowRight aria-hidden className="size-4" /></span>
        </Link>
      </section>
      <Panel className="grid gap-4 md:grid-cols-3">
        {(['analyze', 'assess', 'evidence'] as const).map((k, i) => (
          <Card key={k}>
            <p className="text-xs font-bold text-primary-strong">{t('stepN', { n: i + 1 })}</p>
            <h3 className="mt-1 text-md font-bold">{t(`how.${k}.title`)}</h3>
            <p className="mt-1 text-sm text-text">{t(`how.${k}.body`)}</p>
          </Card>
        ))}
      </Panel>
      <p className="flex max-w-[70ch] gap-2 text-sm text-muted"><Quote aria-hidden className="mt-0.5 size-4 shrink-0" />{t('principle')}</p>
    </div>
  );
}
