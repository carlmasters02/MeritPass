import { getTranslations } from 'next-intl/server';
import { guardPage } from '@/server/guards';
import { getIdentity } from '@/server/services/identity';
import { PageHeader } from '@/components/ui/primitives';
import { IdentityForm } from '@/components/student/identity-form';

// SCR-STU-03 (§24): the legal name as written, plus compatible forms the student approves.
export default async function IdentityPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const session = await guardPage('student');
  const { next } = await searchParams;
  const [t, id] = await Promise.all([getTranslations('student'), getIdentity(session)]);
  const safeNext = next && /^\/student\/[\w\-/]+$/.test(next) ? next : null;
  return (
    <>
      <PageHeader title={t('id.title')} meta={t('id.subtitle')} backHref={safeNext ?? '/student'} backLabel={t('hub.back')} />
      <IdentityForm next={safeNext} initial={{
        legalName: id.record?.legal_name ?? '', preferredName: id.record?.preferred_name ?? '',
        representations: id.representations.map((r) => ({ kind: r.kind, value: r.value, source: r.source, status: r.status, note: (r.warnings as unknown as { en?: string; ja?: string }[])?.[0] ?? null })),
      }} />
    </>
  );
}
