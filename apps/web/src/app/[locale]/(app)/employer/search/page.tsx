import { getTranslations } from 'next-intl/server';
import { ChevronRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { requireOrgMember } from '@/server/authz';
import { guardPage } from '@/server/guards';
import { searchOrg } from '@/server/services/employer-overview';
import { PageHeader, Panel, SectionTitle } from '@/components/ui/primitives';

// Top-bar search (design brief): opportunities by title, applicants by legal name, within the caller's organization.
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await guardPage('employer');
  const { q = '' } = await searchParams;
  const s = await requireOrgMember();
  const [t, r] = await Promise.all([getTranslations('search'), searchOrg(s, q)]);
  return (
    <>
      <PageHeader title={q ? t('resultsFor', { q }) : t('title')} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel aria-labelledby="so"><SectionTitle id="so">{t('opportunities')}</SectionTitle>
          {r.opportunities.length ? <ul className="space-y-2">{r.opportunities.map((o) => <Row key={o.id} href={`/employer/opportunities/${o.id}`} title={o.title} />)}</ul> : <p className="text-sm text-muted">{t('none')}</p>}
        </Panel>
        <Panel aria-labelledby="sa"><SectionTitle id="sa">{t('applicants')}</SectionTitle>
          {r.applicants.length ? <ul className="space-y-2">{r.applicants.map((a) => <Row key={a.id} href={`/employer/applications/${a.id}`} title={a.legalName} sub={a.opportunityTitle} />)}</ul> : <p className="text-sm text-muted">{t('none')}</p>}
        </Panel>
      </div>
    </>
  );
}

function Row({ href, title, sub }: { href: string; title: string; sub?: string }) {
  return (
    <li><Link href={href} className="group flex items-center gap-3 rounded-card bg-paper p-3 hover:outline hover:outline-[1.5px] hover:outline-ink">
      <span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{title}</span>{sub && <span className="text-xs text-muted">{sub}</span>}</span>
      <ChevronRight aria-hidden className="size-4 text-muted group-hover:text-ink" /></Link></li>
  );
}
