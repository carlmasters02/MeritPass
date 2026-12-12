'use client';
import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Copy, Link2, ShieldCheck } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { apiPost } from '@/lib/api';
import { Button, Card, Chip, Notice, Panel, SectionTitle } from '@/components/ui/primitives';
import { FormError } from '@/components/ui/form';

export function ShareLinks({ opportunityId, links }: { opportunityId: string; links: { id: string; hint: string; createdAt: string; revokedAt: string | null; expiresAt: string | null }[] }) {
  const t = useTranslations('share');
  const te = useTranslations('errors');
  const fmt = useFormatter();
  const router = useRouter();
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <Panel>
        <SectionTitle>{t('title')}</SectionTitle>
        <Card className="space-y-4">
          <p className="max-w-[65ch] text-base text-ink">{t('body')}</p>
          <FormError message={error} />
          {url ? (
            <div className="space-y-2">
              <p className="text-sm font-semibold text-ink">{t('newLink')}</p>
              <div className="flex flex-wrap items-center gap-2 rounded-control bg-canvas p-2 outline-ink">
                <code className="min-w-0 flex-1 break-all px-2 text-sm text-ink">{url}</code>
                <Button size="sm" variant="primary" onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); }}>
                  <Copy aria-hidden className="size-4" />{copied ? t('copied') : t('copy')}
                </Button>
              </div>
              <p className="flex gap-1.5 text-xs text-muted"><ShieldCheck aria-hidden className="size-3.5 shrink-0" />{t('onceNote')}</p>
            </div>
          ) : (
            <Button variant="primary" disabled={pending} onClick={async () => {
              setPending(true); setError(null);
              const r = await apiPost<{ url: string }>(`/opportunities/${opportunityId}/share-links`, {});
              setPending(false);
              if (r.ok) { setUrl(r.data.url); router.refresh(); } else setError(te(r.code as never));
            }}><Link2 aria-hidden className="size-4" />{t('create')}</Button>
          )}
        </Card>
      </Panel>
      <Panel aria-labelledby="links">
        <SectionTitle id="links">{t('existing')}</SectionTitle>
        {links.length === 0 ? <p className="text-sm text-muted">{t('none')}</p> : (
          <ul className="space-y-2">
            {links.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-3 rounded-card bg-paper p-3 text-sm">
                <span className="min-w-0 flex-1"><span className="font-semibold text-ink">{t('endsWith', { hint: l.hint })}</span>
                  <span className="block text-xs text-muted">{t('created', { date: fmt.dateTime(new Date(l.createdAt), { dateStyle: 'medium' }) })}</span></span>
                {l.revokedAt ? <Chip>{t('revoked')}</Chip> : (
                  <Button size="sm" variant="danger" onClick={async () => { const r = await apiPost(`/share-links/${l.id}/revoke`, {}); if (!r.ok) setError(te(r.code as never)); router.refresh(); }}>{t('revoke')}</Button>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4"><Notice tone="neutral">{t('channels')}</Notice></div>
      </Panel>
    </div>
  );
}
