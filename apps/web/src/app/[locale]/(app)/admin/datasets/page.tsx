import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getTranslations } from 'next-intl/server';
import { guardPage } from '@/server/guards';
import { adminDatasets } from '@/server/services/portal';
import { Card, Chip, Facts, PageHeader, Panel, SectionTitle } from '@/components/ui/primitives';

type Arm = { reviewSuggestedF1: number; classificationAccuracy: number; categoryAccuracy: number };
type Diff = { point: number; lo: number; hi: number };

async function benchmark() {
  try {
    const p = path.resolve(process.cwd(), '../../tools/bench/results/rc-2026-12-12-a/summary.json');
    return JSON.parse(await readFile(p, 'utf8')) as { benchmarkId: string; arms: Record<'B0' | 'B1' | 'B2', Arm>; diffs: Record<string, Record<string, Diff>>; dataset: { counts: { eval: { records: number; groups: number } } } };
  } catch { return null; }
}

// §21.10 sponsor segment: dataset card with Adaption provenance and the measured benchmark (reported as measured).
export default async function DatasetsPage() {
  const s = await guardPage('admin');
  const [t, versions, bench] = await Promise.all([getTranslations('admin'), adminDatasets(s), benchmark()]);
  const f = (x: number) => x.toFixed(3);
  const d = (x: Diff) => `${x.point >= 0 ? '+' : ''}${x.point.toFixed(3)} [${x.lo.toFixed(3)}, ${x.hi.toFixed(3)}]`;
  return (
    <>
      <PageHeader title={t('dataTitle')} meta={t('dataSubtitle')} />
      <div className="space-y-6">
        {versions.map((v) => {
          const ext = v.external_ref as { adaption?: { datasetId?: string; operation?: string; languages?: string[] }; benchmark?: string } | null;
          return (
            <Panel key={v.id}>
              <SectionTitle action={<Chip tone="caution">{t('preliminary')}</Chip>}>{v.name} v{v.version}</SectionTitle>
              <Card className="space-y-4">
                <Facts items={[
                  { label: t('source'), value: t(`src.${v.source}` as never) },
                  { label: t('adaptionOp'), value: ext?.adaption ? `${ext.adaption.operation} (${(ext.adaption.languages ?? []).join(', ')})` : '—' },
                  { label: t('records'), value: String(v.record_count) },
                  { label: t('exemplars'), value: t('exemplarCounts', { total: v.exemplars.total, reviewed: v.exemplars.humanReviewed }) },
                  { label: t('byLocale'), value: Object.entries(v.exemplars.byLocale).map(([l, n]) => `${l.toUpperCase()} ${n}`).join(', ') },
                  { label: t('review'), value: t(`rev.${v.review_status}` as never) },
                ]} />
                {v.notes && <p className="max-w-[80ch] text-sm text-text">{v.notes}</p>}
                <p className="break-all text-xs text-muted">{t('hash')}: {v.content_hash}</p>
              </Card>
            </Panel>
          );
        })}
        {bench && (
          <Panel aria-labelledby="bench">
            <SectionTitle id="bench">{t('benchTitle', { id: bench.benchmarkId })}</SectionTitle>
            <div className="overflow-x-auto rounded-card bg-paper">
              <table className="w-full min-w-[48rem] text-left text-sm">
                <thead className="text-xs text-muted"><tr>{['metric', 'B0', 'B1', 'B2', 'B2-B0', 'B2-B1'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h === 'metric' ? t('metric') : h}</th>)}</tr></thead>
                <tbody className="divide-y divide-line tabular-nums">
                  {(['reviewSuggestedF1', 'classificationAccuracy', 'categoryAccuracy'] as const).map((m) => (
                    <tr key={m}>
                      <th scope="row" className="px-4 py-3 text-left font-semibold text-ink">{t(`m.${m}`)}</th>
                      <td className="px-4 py-3">{f(bench.arms.B0[m])}</td><td className="px-4 py-3">{f(bench.arms.B1[m])}</td><td className="px-4 py-3">{f(bench.arms.B2[m])}</td>
                      <td className="px-4 py-3">{d(bench.diffs['B2-B0']![m]!)}</td><td className="px-4 py-3">{d(bench.diffs['B2-B1']![m]!)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 max-w-[80ch] text-sm text-text">{t('benchReading', { n: bench.dataset.counts.eval.records, g: bench.dataset.counts.eval.groups })}</p>
            <p className="mt-1 text-xs text-muted">{t('arms')}</p>
          </Panel>
        )}
      </div>
    </>
  );
}
