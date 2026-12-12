'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { RotateCcw } from 'lucide-react';
import { apiPost } from '@/lib/api';
import { Button, Card, Notice, Panel } from '@/components/ui/primitives';
import { Field, FormError } from '@/components/ui/form';

export function DemoReset({ enabled }: { enabled: boolean }) {
  const t = useTranslations('admin');
  const te = useTranslations('errors');
  const [confirm, setConfirm] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ seedVersion: string; durationMs: number; prebuiltShareUrl: string } | null>(null);
  if (!enabled) return <Notice tone="caution">{t('demoDisabled')}</Notice>;
  return (
    <Panel>
      <Card className="max-w-xl space-y-4 outline-ink">
        <p className="text-sm text-text">{t('demoBody')}</p>
        <Field id="confirm" label={t('demoConfirm')} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
        <FormError message={error} />
        <Button variant="primary" disabled={confirm !== 'RESET DEMO' || pending} onClick={async () => {
          setPending(true); setError(null);
          const r = await apiPost<{ seedVersion: string; durationMs: number; prebuiltShareUrl: string }>('/admin/demo/reset', { confirm });
          setPending(false);
          if (r.ok) setResult(r.data); else setError(te(r.code as never));
        }}><RotateCcw aria-hidden className="size-4" />{pending ? t('resetting') : t('reset')}</Button>
        {result && <Notice tone="positive" title={t('resetDone', { ms: result.durationMs })}>{t('signInAgain')} <code className="break-all">{result.prebuiltShareUrl}</code></Notice>}
      </Card>
    </Panel>
  );
}
