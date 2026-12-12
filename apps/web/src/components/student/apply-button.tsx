'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { apiPost } from '@/lib/api';
import { Button, LinkButton } from '@/components/ui/primitives';
import { FormError } from '@/components/ui/form';

export function ApplyButton({ code, signedIn, accountType }: { code: string; signedIn: boolean; accountType: string | null }) {
  const t = useTranslations('pub');
  const te = useTranslations('errors');
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const next = `/o/${code}`;
  if (!signedIn) {
    return (
      <div className="space-y-2">
        <LinkButton href={`/auth/sign-up?type=student&next=${encodeURIComponent(next)}`} variant="primary" className="w-full">{t('apply')}<ArrowRight aria-hidden className="size-4" /></LinkButton>
        <LinkButton href={`/auth/sign-in?next=${encodeURIComponent(next)}`} variant="quiet" className="w-full">{t('haveAccount')}</LinkButton>
      </div>
    );
  }
  if (accountType !== 'student') return <p className="rounded-control bg-canvas p-3 text-sm text-text">{t('employerView')}</p>;
  return (
    <div className="space-y-2">
      <FormError message={error} />
      <Button variant="primary" className="w-full" disabled={pending} onClick={async () => {
        setPending(true); setError(null);
        const r = await apiPost<{ applicationId: string }>('/applications', { code });
        if (!r.ok) { setPending(false); setError(te(r.code as never)); return; }
        router.push(`/student/applications/${r.data.applicationId}`);
      }}>{t('apply')}<ArrowRight aria-hidden className="size-4" /></Button>
    </div>
  );
}
