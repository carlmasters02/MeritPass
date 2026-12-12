'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { MessageSquare } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { apiPost } from '@/lib/api';
import { Button, Card, Notice } from '@/components/ui/primitives';
import { FormError, TextArea } from '@/components/ui/form';

export function ReviewRequestForm({ applicationId, openRequest, resolvedNote }: { applicationId: string; openRequest: boolean; resolvedNote: string | null }) {
  const t = useTranslations('results');
  const te = useTranslations('errors');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  if (openRequest) return <Notice tone="caution" icon={<MessageSquare className="size-4" />} title={t('requestOpen')}>{t('requestOpenBody')}</Notice>;
  return (
    <Card className="space-y-3">
      <h2 className="text-md font-bold">{t('requestTitle')}</h2>
      <p className="text-sm text-text">{t('requestBody')}</p>
      {resolvedNote && <Notice tone="positive" title={t('resolved')}>{resolvedNote}</Notice>}
      {!open ? <Button variant="secondary" onClick={() => setOpen(true)}>{t('request')}</Button> : (
        <form className="space-y-3" onSubmit={async (e) => {
          e.preventDefault(); setPending(true); setError(null);
          const r = await apiPost(`/applications/${applicationId}/review-requests`, { reason });
          setPending(false);
          if (!r.ok) { setError(te(r.code as never)); return; }
          router.refresh();
        }}>
          <FormError message={error} />
          <TextArea id="reason" label={t('reason')} hint={t('reasonHint')} value={reason} onChange={(e) => setReason(e.target.value)} minLength={10} maxLength={1000} required className="min-h-24" />
          <Button type="submit" variant="primary" disabled={pending || reason.trim().length < 10}>{t('send')}</Button>
        </form>
      )}
    </Card>
  );
}
