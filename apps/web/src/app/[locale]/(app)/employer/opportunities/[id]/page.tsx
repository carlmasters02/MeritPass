import { getTranslations } from 'next-intl/server';
import { requireOrgMember } from '@/server/authz';
import { getOpportunity } from '@/server/services/opportunities';
import { Card, Facts, LinkButton, Panel, SectionTitle } from '@/components/ui/primitives';
import { StartAnalysisButton } from '@/components/employer/start-analysis-button';

// Description step: the employer's own job description, unchanged, and the entry to analysis.
export default async function DescriptionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireOrgMember();
  const [opp, t, tn] = await Promise.all([getOpportunity(s, id), getTranslations('employer'), getTranslations('newOpp')]);
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <Panel>
        <SectionTitle>{t('yourDescription')}</SectionTitle>
        <Card><p className="prose-plain max-w-[75ch] text-base leading-relaxed text-ink">{opp.description_raw}</p></Card>
      </Panel>
      <div className="space-y-4">
        <Card className="outline-ink">
          <Facts items={[
            { label: tn('employmentType'), value: tn(`type.${opp.employment_type}` as never) },
            { label: tn('roleFamily'), value: tn(`family.${opp.role_family}` as never) },
            ...(opp.location_text ? [{ label: tn('location'), value: opp.location_text }] : []),
            ...(opp.work_style ? [{ label: tn('workStyle'), value: tn(`style.${opp.work_style}` as never) }] : []),
            ...(opp.compensation_text ? [{ label: tn('compensation'), value: opp.compensation_text }] : []),
          ]} />
        </Card>
        {opp.status === 'draft' || opp.status === 'requirements_review'
          ? <StartAnalysisButton opportunityId={opp.id} again={opp.status === 'requirements_review'} />
          : <LinkButton href={`/employer/opportunities/${opp.id}/requirements`} variant="secondary">{t('viewRequirements')}</LinkButton>}
        <p className="text-xs text-muted">{t('descriptionLocked')}</p>
      </div>
    </div>
  );
}
