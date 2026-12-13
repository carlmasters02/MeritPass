import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ComponentProps, HTMLAttributes, ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

// Designer prototype (MeritPass_updated.zip): white panels (22) with hairline + soft shadow on the page canvas;
// cards (14) and controls (12) inside. Primary actions carry a violet glow and lift slightly on hover.

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger';
const base = 'inline-flex items-center justify-center gap-2 rounded-control font-semibold leading-none whitespace-nowrap transition-[transform,box-shadow,background-color,border-color] duration-200 disabled:cursor-not-allowed disabled:opacity-55';
const sizes = { md: 'h-10 px-4 text-sm', sm: 'h-9 px-3.5 text-sm' } as const;
const variants: Record<Variant, string> = {
  primary: 'bg-primary text-on-primary shadow-primary hover:bg-primary-strong hover:-translate-y-0.5 disabled:translate-y-0',
  secondary: 'border border-line bg-paper text-ink hover:border-primary-ring hover:bg-canvas',
  quiet: 'text-primary-strong hover:bg-primary-wash',
  danger: 'bg-attention-wash text-attention-ink hover:bg-attention-tint',
};
export const buttonClass = (variant: Variant = 'secondary', size: keyof typeof sizes = 'md', className?: string) =>
  cn(base, sizes[size], variants[variant], className);

export function Button({ variant = 'secondary', size = 'md', className, type = 'button', ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof sizes }) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}

export function LinkButton({ variant = 'secondary', size = 'md', className, ...props }:
  ComponentProps<typeof Link> & { variant?: Variant; size?: keyof typeof sizes }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

export function ExternalLinkButton({ variant = 'secondary', size = 'md', className, ...props }:
  AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: Variant; size?: keyof typeof sizes }) {
  return <a className={buttonClass(variant, size, className)} {...props} />;
}

export function Panel({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={cn('mp-panel rounded-panel border border-line bg-paper p-5 shadow-card sm:p-[22px]', className)} {...props} />;
}

export function Card({ className, selected, ...props }: HTMLAttributes<HTMLDivElement> & { selected?: boolean }) {
  return <div className={cn('rounded-card border border-line bg-paper p-4 sm:p-5', selected && 'border-primary-ring bg-primary-wash', className)} {...props} />;
}

export function SectionTitle({ children, action, id }: { children: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 id={id} className="text-md font-bold tracking-[-0.01em]">{children}</h2>
      {action}
    </div>
  );
}

export function PageHeader({ title, backHref, backLabel, meta, actions }:
  { title: ReactNode; backHref?: string; backLabel?: string; meta?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        {backHref && (
          <Link href={backHref} aria-label={backLabel} className="grid size-9 shrink-0 place-items-center rounded-control border border-line bg-paper text-muted transition hover:border-primary-ring hover:text-primary-strong">
            <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
          </Link>
        )}
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-[-0.035em]">{title}</h1>
          {meta && <div className="mt-1 text-sm text-muted">{meta}</div>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** Tabs as links (server-rendered): a segmented bar; the current tab is the dark pill (designer prototype). */
export function TabLinks({ tabs, current, label }: { tabs: { key: string; href: string; label: string; badge?: ReactNode }[]; current: string; label: string }) {
  return (
    <nav aria-label={label} className="mb-4 flex w-fit max-w-full gap-1 overflow-x-auto rounded-control border border-line bg-paper p-1">
      {tabs.map((t) => {
        const on = t.key === current;
        return (
          <Link key={t.key} href={t.href} aria-current={on ? 'page' : undefined}
            className={cn('inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-[9px] px-4 text-sm font-semibold transition',
              on ? 'bg-ink text-on-primary shadow-card' : 'text-muted hover:bg-canvas hover:text-ink')}>
            {t.label}{t.badge}
          </Link>
        );
      })}
    </nav>
  );
}

/** Labeled facts (replaces "A · B · C" meta strings). */
export function Facts({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
      {items.map((i) => (
        <div key={i.label} className="min-w-0">
          <dt className="text-xs text-muted">{i.label}</dt>
          <dd className="font-semibold text-ink">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Chip({ tone = 'neutral', icon, children, className }: { tone?: 'neutral' | 'primary' | 'positive' | 'caution' | 'attention'; icon?: ReactNode; children: ReactNode; className?: string }) {
  const tones = {
    neutral: 'bg-neutral-tint text-muted',
    primary: 'bg-primary-tint text-primary-strong',
    positive: 'bg-positive-tint text-positive-ink',
    caution: 'bg-caution-tint text-caution-ink',
    attention: 'bg-attention-wash text-attention-ink',
  };
  return <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold leading-none', tones[tone], className)}>{icon}{children}</span>;
}

export function Notice({ tone = 'neutral', title, children, icon }: { tone?: 'neutral' | 'caution' | 'attention' | 'positive'; title?: ReactNode; children?: ReactNode; icon?: ReactNode }) {
  const tones = { neutral: 'border border-primary-tint bg-primary-wash', caution: 'bg-caution-tint', attention: 'bg-attention-wash', positive: 'bg-positive-tint' };
  return (
    <div role={tone === 'attention' ? 'alert' : undefined} className={cn('flex gap-3 rounded-card p-4 text-sm', tones[tone])}>
      {icon && <span aria-hidden className="mt-0.5 shrink-0 text-ink">{icon}</span>}
      <div className="min-w-0 space-y-1">{title && <p className="font-semibold text-ink">{title}</p>}{children && <div className="text-text">{children}</div>}</div>
    </div>
  );
}
