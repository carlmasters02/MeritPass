import { CircleCheck, CircleDashed, CircleHelp, CircleMinus } from 'lucide-react';
import { cn } from '@/lib/cn';

// §19.8 labeling: every AI-produced artifact shows where it came from. Live output names the provider and model;
// mock and recorded output are labeled as such and are never presented as live. Template content is not AI.
export type Provenance = { kind: 'live'; model?: string | null } | { kind: 'mock' } | { kind: 'recorded' } | { kind: 'template' };

export function ProvenanceBadge({ source, labels }: {
  source: Provenance;
  labels: { ai: string; live: string; mock: string; recorded: string; template: string };
}) {
  const text = source.kind === 'live' ? `${labels.live}${source.model ? ` (${source.model})` : ''}`
    : source.kind === 'mock' ? labels.mock : source.kind === 'recorded' ? labels.recorded : labels.template;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
      {source.kind !== 'template' && (
        <span className={cn('rounded-[6px] px-1.5 py-0.5 text-[0.6875rem] font-bold text-ink', source.kind === 'live' ? 'bg-paper outline-ink' : 'bg-caution-tint')}>{labels.ai}</span>
      )}
      <span>{text}</span>
    </span>
  );
}

export type Level = 'demonstrated' | 'partially_demonstrated' | 'not_demonstrated' | 'insufficient_evidence';
const LEVEL = {
  demonstrated: { tone: 'bg-positive-tint text-positive-ink', bar: 'bg-positive-tint', Icon: CircleCheck },
  partially_demonstrated: { tone: 'bg-caution-tint text-caution-ink', bar: 'bg-caution-tint', Icon: CircleDashed },
  not_demonstrated: { tone: 'bg-attention-wash text-attention-ink', bar: 'bg-attention-tint', Icon: CircleMinus },
  insufficient_evidence: { tone: 'bg-canvas text-text', bar: 'bg-line', Icon: CircleHelp },
} as const;

/** Competency level: tint + icon + words (never color alone). */
export function LevelChip({ level, label }: { level: Level; label: string }) {
  const { tone, Icon } = LEVEL[level];
  return <span className={cn('inline-flex items-center gap-1.5 rounded-control px-2 py-1 text-xs font-semibold', tone)}><Icon aria-hidden className="size-3.5" />{label}</span>;
}

/**
 * Evidence strip: one segment per competency, width by weight, tinted by level — the reference's distribution bar,
 * re-purposed so there is no overall score (§3.2). Accessible as a list.
 */
export function EvidenceStrip({ items, levelLabels, label }: {
  items: { key: string; name: string; level: Level; weight: number; essential: boolean }[];
  levelLabels: Record<Level, string>;
  label: string;
}) {
  const total = items.reduce((a, i) => a + i.weight, 0) || 1;
  const counts = (Object.keys(LEVEL) as Level[]).map((l) => ({ l, n: items.filter((i) => i.level === l).length })).filter((x) => x.n);
  return (
    <div>
      <ul aria-label={label} className="flex h-4 overflow-hidden rounded-[6px] outline-ink">
        {items.map((i) => (
          <li key={i.key} title={`${i.name}: ${levelLabels[i.level]}`} style={{ width: `${(i.weight / total) * 100}%` }}
            className={cn('h-full border-r border-ink/70 last:border-r-0', LEVEL[i.level].bar)}>
            <span className="sr-only">{i.name}: {levelLabels[i.level]}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted" aria-hidden>
        {counts.map(({ l, n }) => {
          const { Icon } = LEVEL[l];
          return <span key={l} className="inline-flex items-center gap-1"><Icon className="size-3.5 text-ink" />{n} {levelLabels[l]}</span>;
        })}
      </p>
    </div>
  );
}
