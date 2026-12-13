import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import type { Block } from '@/content/legal';

// Renders the legal content format (src/content/legal/types.ts) as React elements. Only **bold** and [text](href)
// are recognised; everything else is plain text, so no HTML from content is ever interpreted.
const link = 'font-semibold text-primary-strong underline underline-offset-2';

export function Inline({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(/\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const [, bold, label = '', href = ''] = m;
    const k = m.index;
    if (bold !== undefined) out.push(<strong key={k} className="font-semibold text-ink">{bold}</strong>);
    else if (href.startsWith('/')) out.push(<Link key={k} href={href} className={link}>{label}</Link>);
    else out.push(<a key={k} href={href} rel="noopener noreferrer" className={link}>{label}</a>);
    last = k + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

export function LegalBlock({ block }: { block: Block }) {
  if (typeof block === 'string') return <p className="max-w-[72ch]"><Inline text={block} /></p>;
  if ('list' in block) {
    return <ul className="max-w-[72ch] list-disc space-y-1.5 pl-5 marker:text-muted">{block.list.map((x, i) => <li key={i}><Inline text={x} /></li>)}</ul>;
  }
  return (
    // Focusable so keyboard users can scroll a table that is wider than a phone screen.
    <div tabIndex={0} role="region" aria-label={block.table.head.join(', ')} className="overflow-x-auto rounded-card border border-line focus-visible:outline-2 focus-visible:outline-offset-2">

      <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
        <thead className="bg-canvas text-ink">
          <tr>{block.table.head.map((h) => <th key={h} scope="col" className="px-3 py-2.5 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody>
          {block.table.rows.map((r, i) => (
            <tr key={i} className="border-t border-line align-top">
              {r.map((c, j) => j === 0
                ? <th key={j} scope="row" className="px-3 py-2.5 font-semibold text-ink"><Inline text={c} /></th>
                : <td key={j} className="px-3 py-2.5"><Inline text={c} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
