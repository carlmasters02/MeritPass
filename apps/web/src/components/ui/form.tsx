import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

const control = 'w-full rounded-control border border-line-strong bg-paper px-3 py-2.5 text-base text-ink placeholder:text-muted/80 hover:border-ink/60 aria-[invalid=true]:border-attention-ink disabled:bg-canvas';

function Wrap({ id, label, hint, error, children, optional }: { id: string; label: ReactNode; hint?: ReactNode; error?: string; children: ReactNode; optional?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="flex items-baseline gap-2 text-sm font-semibold text-ink">{label}{optional && <span className="text-xs font-normal text-muted">{optional}</span>}</label>
      {children}
      {hint && <p id={`${id}-hint`} className="text-xs text-muted">{hint}</p>}
      {error && <p id={`${id}-error`} className="text-xs font-semibold text-attention-ink">{error}</p>}
    </div>
  );
}
const describedBy = (id: string, hint?: unknown, error?: unknown) =>
  [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') || undefined;

export function Field({ label, hint, error, id, optional, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; hint?: ReactNode; error?: string; id: string; optional?: string }) {
  return (
    <Wrap id={id} label={label} hint={hint} error={error} optional={optional}>
      <input id={id} aria-describedby={describedBy(id, hint, error)} aria-invalid={error ? true : undefined} className={cn(control, className)} {...props} />
    </Wrap>
  );
}

export function TextArea({ label, hint, error, id, optional, className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: ReactNode; hint?: ReactNode; error?: string; id: string; optional?: string }) {
  return (
    <Wrap id={id} label={label} hint={hint} error={error} optional={optional}>
      <textarea id={id} aria-describedby={describedBy(id, hint, error)} aria-invalid={error ? true : undefined} className={cn(control, 'min-h-28 leading-relaxed', className)} {...props} />
    </Wrap>
  );
}

export function Select({ label, hint, error, id, children, className, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: ReactNode; hint?: ReactNode; error?: string; id: string }) {
  return (
    <Wrap id={id} label={label} hint={hint} error={error}>
      <select id={id} aria-describedby={describedBy(id, hint, error)} aria-invalid={error ? true : undefined} className={cn(control, 'pr-8', className)} {...props}>{children}</select>
    </Wrap>
  );
}

export function Check({ id, label, hint, ...props }: InputHTMLAttributes<HTMLInputElement> & { id: string; label: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex gap-3">
      <input id={id} type="checkbox" aria-describedby={hint ? `${id}-hint` : undefined} className="mt-1 size-5 shrink-0 accent-[var(--mp-primary)]" {...props} />
      <div>
        <label htmlFor={id} className="text-sm font-semibold text-ink">{label}</label>
        {hint && <p id={`${id}-hint`} className="text-xs text-muted">{hint}</p>}
      </div>
    </div>
  );
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return <p role="alert" className="rounded-control bg-attention-wash px-3 py-2 text-sm font-semibold text-attention-ink">{message}</p>;
}
