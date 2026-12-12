import { getTranslations } from 'next-intl/server';
import { requireOrgMember } from '@/server/authz';
import { getOpportunity } from '@/server/services/opportunities';
import { listShareLinks } from '@/server/services/share-links';
import { EmptyState } from '@/components/ui/illustrations';
import { ShareLinks } from '@/components/employer/share-links';

export default async function SharePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireOrgMember();
  const [opp, t] = await Promise.all([getOpportunity(s, id), getTranslations('share')]);
  if (opp.status !== 'published') return <EmptyState title={t('lockedTitle')} body={t('lockedBody')} />;
  const links = await listShareLinks(s, opp.id);
  return <ShareLinks opportunityId={opp.id} links={links.map((l) => ({ id: l.id, hint: l.code_hint, createdAt: l.created_at, revokedAt: l.revoked_at, expiresAt: l.expires_at }))} />;
}
