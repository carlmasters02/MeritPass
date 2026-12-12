import { getTranslations } from 'next-intl/server';
import { requireOrgMember } from '@/server/authz';
import { guardPage } from '@/server/guards';
import { Card, Facts, PageHeader, Panel } from '@/components/ui/primitives';

// Company profile (sidebar item from the design brief). Read-only in the hackathon build (FR-ORG-01 partial).
export default async function CompanyPage() {
  await guardPage('employer');
  const s = await requireOrgMember();
  const t = await getTranslations('company');
  const { data: org } = await s.db.from('organizations').select('name, name_ja, website, industry, size_band, description').eq('id', s.orgId).single();
  const { count: members } = await s.db.from('organization_members').select('user_id', { count: 'exact', head: true }).eq('org_id', s.orgId);
  return (
    <>
      <PageHeader title={t('title')} meta={t('subtitle')} />
      <Panel>
        <Card className="space-y-5">
          <Facts items={[
            { label: t('name'), value: org?.name ?? '' },
            ...(org?.name_ja ? [{ label: t('nameJa'), value: org.name_ja }] : []),
            ...(org?.website ? [{ label: t('website'), value: org.website }] : []),
            ...(org?.industry ? [{ label: t('industry'), value: org.industry }] : []),
            ...(org?.size_band ? [{ label: t('size'), value: t('employees', { band: org.size_band }) }] : []),
            { label: t('members'), value: String(members ?? 1) },
          ]} />
          {org?.description && <p className="max-w-[70ch] text-base text-text">{org.description}</p>}
          <p className="text-xs text-muted">{t('readOnly')}</p>
        </Card>
      </Panel>
    </>
  );
}
