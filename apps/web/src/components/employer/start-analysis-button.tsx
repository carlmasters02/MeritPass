'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Sparkles } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { apiPost } from '@/lib/api';
import { Button } from '@/components/ui/primitives';
import { FormError } from '@/components/ui/form';

export function StartAnalysisButton({ opportunityId, again }: { opportunityId: string; again?: boolean }) {
  const t = useTranslations('employer');
  const te = useTranslations('errors');
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <FormError message={error} />
      <Button variant={again ? 'secondary' : 'primary'} className="w-full" disabled={pending} onClick={async () => {
        setPending(true); setError(null);
        const r = await apiPost<{ operationId: string }>(`/opportunities/${opportunityId}/analyses`, {});
        if (!r.ok) { setPending(false); setError(te(r.code as never)); return; }
        router.push(`/employer/opportunities/${opportunityId}/requirements?op=${r.data.operationId}`);
      }}>
        <Sparkles aria-hidden className="size-4" />{again ? t('analyzeAgain') : t('analyze')}
      </Button>
    </div>
  );
}
