import { getTranslations } from 'next-intl/server';
import { guardPage } from '@/server/guards';
import { adminAiUsage } from '@/server/services/portal';
import { Card, Chip, PageHeader, Panel } from '@/components/ui/primitives';

// FR-ADM-01: AI usage — real calls with latency and provider-reported cost; mock and recorded rows are labeled.
export default async function AdminUsagePage() {
  const s = await guardPage('admin');
  const [t, u] = await Promise.all([getTranslations('admin'), adminAiUsage(s, 7)]);
  const live = u.rows.filter((r) => !r.isMock);
  const cost = live.reduce((a, r) => a + r.costUsd, 0);
  return (
    <>
      <PageHeader title={t('usageTitle')} meta={t('usageSubtitle', { days: u.days })} />
      <Panel className="space-y-4">
        <Card className="flex flex-wrap gap-x-10 gap-y-3">
          <p><span className="block text-xs text-muted">{t('liveCalls')}</span><span className="text-lg font-bold text-ink">{live.reduce((a, r) => a + r.calls, 0)}</span></p>
          <p><span className="block text-xs text-muted">{t('liveCost')}</span><span className="text-lg font-bold text-ink">${cost.toFixed(4)}</span></p>
          <p className="max-w-[50ch] self-center text-xs text-muted">{t('costNote')}</p>
        </Card>
        <div className="overflow-x-auto rounded-card bg-paper">
          <table className="w-full min-w-[56rem] text-left text-sm">
            <caption className="sr-only">{t('usageTitle')}</caption>
            <thead className="text-xs text-muted"><tr>{['kind', 'source', 'model', 'calls', 'ok', 'first', 'p50', 'p95', 'cost'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{t(`col.${h}`)}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {u.rows.map((r) => (
                <tr key={`${r.kind}${r.provider}${r.model}`}>
                  <td className="px-4 py-3 font-semibold text-ink">{t(`kind.${r.kind}` as never)}</td>
                  <td className="px-4 py-3">{r.provider === 'aiand' ? <Chip tone="primary">ai&</Chip> : <Chip tone="caution">{t(`source.${r.provider}` as never)}</Chip>}</td>
                  <td className="px-4 py-3 text-text">{r.model}</td>
                  <td className="px-4 py-3 tabular-nums">{r.calls}</td>
                  <td className="px-4 py-3 tabular-nums">{r.succeeded}</td>
                  <td className="px-4 py-3 tabular-nums">{r.firstAttemptValid}</td>
                  <td className="px-4 py-3 tabular-nums">{r.latencyP50Ms != null ? `${(r.latencyP50Ms / 1000).toFixed(1)} s` : ''}</td>
                  <td className="px-4 py-3 tabular-nums">{r.latencyP95Ms != null ? `${(r.latencyP95Ms / 1000).toFixed(1)} s` : ''}</td>
                  <td className="px-4 py-3 tabular-nums">{r.isMock ? '—' : `$${r.costUsd.toFixed(4)}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted">{t('synthetic')}</p>
      </Panel>
    </>
  );
}
