'use client';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CircleCheck, LoaderCircle, TriangleAlert } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

type Op = { status: string; stage: string | null; errorCode: string | null; isMock: boolean; provider: string; model: string | null };

/** Polls API 44 every 2 s (5 s after 30 s) and shows the stages (§14.5). Refreshes the page when the work is stored. */
export function OperationProgress({ operationId, kind }: { operationId: string; kind: 'analysis' | 'generation' }) {
  const t = useTranslations('ops');
  const router = useRouter();
  const [op, setOp] = useState<Op | null>(null);
  useEffect(() => {
    let stop = false;
    const started = Date.now();
    const tick = async () => {
      const r = await fetch(`/api/v1/ai-operations/${operationId}`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
      if (stop) return;
      if (r) setOp(r);
      if (r && (r.status === 'succeeded' || r.status === 'failed')) { setTimeout(() => router.refresh(), 600); return; }
      setTimeout(tick, Date.now() - started > 30_000 ? 5000 : 2000);
    };
    tick();
    return () => { stop = true; };
  }, [operationId, router]);
  const stages = ['queued', 'validating', 'saving', 'done'] as const;
  const at = op?.status === 'succeeded' ? 3 : Math.max(0, stages.indexOf((op?.stage ?? 'queued') as (typeof stages)[number]));
  if (op?.status === 'failed') {
    return (
      <div role="alert" className="flex gap-3 rounded-card bg-attention-wash p-4 text-sm text-attention-ink">
        <TriangleAlert aria-hidden className="size-5 shrink-0" />
        <div><p className="font-semibold">{t('failed')}</p><p>{t(`error.${op.errorCode ?? 'INTERNAL'}` as never)}</p></div>
      </div>
    );
  }
  return (
    <div className="rounded-card bg-paper p-5" aria-live="polite">
      <p className="font-semibold text-ink">{t(`${kind}.title`)}</p>
      <p className="mt-1 text-sm text-muted">{t(`${kind}.body`)}</p>
      <ol className="mt-4 grid gap-2 sm:grid-cols-4">
        {stages.map((s, i) => (
          <li key={s} className={cn('flex items-center gap-2 rounded-control px-3 py-2 text-sm', i < at ? 'bg-positive-tint text-positive-ink' : i === at ? 'bg-primary-tint text-ink outline-ink' : 'bg-canvas text-muted')}>
            {i < at ? <CircleCheck aria-hidden className="size-4" /> : i === at ? <LoaderCircle aria-hidden className="size-4 motion-safe:animate-spin" /> : <span className="inline-block size-4" />}
            {t(`${kind}.stage.${s}`)}
          </li>
        ))}
      </ol>
      {op && <p className="mt-3 text-xs text-muted">{op.isMock ? t('mockNote') : t('liveNote', { model: op.model ?? '' })}</p>}
    </div>
  );
}
