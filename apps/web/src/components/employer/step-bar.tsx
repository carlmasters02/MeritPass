'use client';
import { Check, Lock } from 'lucide-react';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

/** The employer workflow is a real sequence, so steps are numbered. Current step = stamp-outlined tint chip. */
export function StepBar({ steps, label }: { steps: { key: string; href: string; label: string; reachable: boolean; done: boolean }[]; label: string }) {
  const path = usePathname();
  const current = [...steps].reverse().find((s) => path === s.href || path.startsWith(`${s.href}/`))?.key ?? steps[0]!.key;
  return (
    <nav aria-label={label} className="mb-6 overflow-x-auto">
      <ol className="flex min-w-max gap-1.5">
        {steps.map((s, i) => {
          const on = s.key === current;
          const body = (
            <>
              <span aria-hidden className={cn('grid size-6 place-items-center rounded-full text-xs font-bold', s.done ? 'bg-positive-tint text-positive-ink' : on ? 'bg-paper text-ink' : 'bg-canvas text-muted')}>
                {s.done ? <Check className="size-3.5" /> : !s.reachable ? <Lock className="size-3" /> : i + 1}
              </span>
              {s.label}
            </>
          );
          return (
            <li key={s.key}>
              {s.reachable ? (
                <Link href={s.href} aria-current={on ? 'step' : undefined}
                  className={cn('inline-flex h-10 items-center gap-2 rounded-control px-3 text-sm font-semibold', on ? 'outline-ink bg-primary-tint text-ink' : 'text-text hover:bg-primary-wash')}>{body}</Link>
              ) : (
                <span aria-disabled className="inline-flex h-10 items-center gap-2 rounded-control px-3 text-sm font-semibold text-muted">{body}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
