import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { BadgeCheck, Building2, Clock, ListChecks, MapPin, ShieldCheck } from 'lucide-react';
import { getSession } from '@/server/authz';
import { publicOpportunity } from '@/server/services/portal';
import { Card, Chip, Panel } from '@/components/ui/primitives';
import { ApplyButton } from '@/components/student/apply-button';

type Txt = { en?: string; ja?: string } | null;

// SCR-PUB-05: what a candidate sees from the employer's own link. Allow-listed data only (§17.6).
export default async function PublicOpportunityPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(code)) notFound();
  const [dto, t, locale, session] = await Promise.all([publicOpportunity(code), getTranslations('pub'), getLocale(), getSession()]);
  if (!dto) notFound();
  const pick = (x: Txt) => (x ? (locale === 'ja' ? x.ja ?? x.en : x.en ?? x.ja) ?? '' : '');
  const orgName = locale === 'ja' && dto.org.nameJa ? dto.org.nameJa : dto.org.name;
  const assessed = dto.competencies.filter((c) => c.assessed);
  const required = dto.screeningRequirements.filter((r) => !r.preferred);
  const preferred = [...dto.screeningRequirements.filter((r) => r.preferred), ...dto.preferredRequirements];
  return (
    <div className="grid gap-6 pt-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-6">
        <header className="space-y-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-muted"><Building2 aria-hidden className="size-4" />{orgName}</p>
          <h1 className="max-w-[22ch] text-2xl font-extrabold leading-[1.1] tracking-[-0.02em]">{dto.title}</h1>
          <p className="flex flex-wrap gap-2">
            <Chip tone="primary">{t(`type.${dto.employmentType}` as never)}</Chip>
            {dto.locationText && <Chip icon={<MapPin aria-hidden className="size-3" />}>{dto.locationText}</Chip>}
            {dto.workStyle && <Chip>{t(`style.${dto.workStyle}` as never)}</Chip>}
            {dto.compensationText && <Chip>{dto.compensationText}</Chip>}
          </p>
        </header>
        <Panel aria-labelledby="show">
          <h2 id="show" className="mb-1 text-lg font-bold">{t('showTitle')}</h2>
          <p className="mb-4 max-w-[65ch] text-sm text-text">{t('showBody')}</p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {assessed.map((c) => (
              <li key={pick(c.name as Txt)} className="rounded-card bg-paper p-4">
                <p className="flex items-start gap-2 font-semibold text-ink"><BadgeCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-primary-strong" />{pick(c.name as Txt)}</p>
                <p className="mt-1 text-sm text-text">{pick(c.description as Txt)}</p>
              </li>
            ))}
          </ul>
        </Panel>
        {(required.length > 0 || preferred.length > 0) && (
          <Panel aria-labelledby="reqs">
            <h2 id="reqs" className="mb-3 text-lg font-bold">{t('requirementsTitle')}</h2>
            <Card className="space-y-4">
              {required.length > 0 && <div><p className="mb-1 text-sm font-semibold text-ink">{t('required')}</p>
                <ul className="list-disc space-y-1 pl-5 text-sm text-text">{required.map((r) => <li key={r.text}>{r.text}</li>)}</ul></div>}
              {preferred.length > 0 && <div><p className="mb-1 text-sm font-semibold text-ink">{t('preferred')}</p>
                <ul className="list-disc space-y-1 pl-5 text-sm text-text">{preferred.map((r) => <li key={r.text}>{r.text}</li>)}</ul></div>}
            </Card>
          </Panel>
        )}
      </div>
      <aside className="min-w-0 space-y-4 lg:sticky lg:top-6 lg:self-start">
        <Card className="space-y-4 outline-ink">
          <h2 className="text-md font-bold">{t('assessmentTitle')}</h2>
          <ul className="space-y-2 text-sm text-ink">
            <li className="flex items-center gap-2"><Clock aria-hidden className="size-4" />{t('minutes', { n: dto.assessment.timeLimitMinutes })}</li>
            <li className="flex items-center gap-2"><ListChecks aria-hidden className="size-4" />{t('tasks', { n: dto.assessment.itemCount })}</li>
          </ul>
          <div className="space-y-2 text-sm">
            <p className="text-text">{pick(dto.assessment.permittedResources as Txt)}</p>
            <p className="text-text">{pick(dto.assessment.languageAccommodations as Txt)}</p>
          </div>
          <ApplyButton code={code} signedIn={!!session} accountType={session?.accountType ?? null} />
          <p className="flex gap-1.5 text-xs text-muted"><ShieldCheck aria-hidden className="mt-0.5 size-3.5 shrink-0" />{t('privacy')}</p>
        </Card>
        {locale !== 'en' && locale !== 'ja' && <p className="text-xs text-muted">{t('contentLanguage')}</p>}
      </aside>
    </div>
  );
}
