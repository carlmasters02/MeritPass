// Hand-drawn line illustrations (original, in the spirit of the reference's doodles). Decorative: aria-hidden.
const ink = 'var(--mp-ink)';

/** A hanko-style stamp lifting off a sheet, leaving its seal — used where a human decision is recorded. */
export function StampDoodle({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 240 190" className={className} fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M30 140 L150 116 L206 158 L84 184 Z" fill="var(--mp-paper)" />
      <path d="M66 150 L118 140 M72 161 L136 148 M80 172 L112 165" strokeWidth="1.6" opacity=".5" />
      <circle cx="160" cy="146" r="17" fill="var(--mp-attention-tint)" />
      <circle cx="160" cy="146" r="11" strokeWidth="1.6" />
      <path d="M154 146 l4 4 l8 -9" strokeWidth="2" />
      <path d="M118 76 h40 v34 c0 6 -40 6 -40 0 z" fill="var(--mp-primary-tint)" />
      <path d="M126 76 c0 -18 4 -30 12 -34 c8 4 12 16 12 34" fill="var(--mp-primary)" />
      <circle cx="138" cy="36" r="9" fill="var(--mp-paper)" />
      <path d="M112 118 l-6 6 M164 118 l6 6 M138 122 v8" strokeWidth="1.8" />
      <path d="M40 92 c6 -6 12 6 18 0 s12 6 18 0" />
      <path d="M198 70 l6 -6 m-6 0 l6 6" />
      <path d="M56 50 c-4 -10 8 -14 6 -4 c-2 10 12 8 8 -2" />
      <circle cx="208" cy="112" r="3" />
      <path d="M24 120 l8 2 m-4 -6 l0 8" />
    </svg>
  );
}

/** Stacked sheets with a magnifier — empty lists ("nothing here yet"). */
export function SheetsDoodle({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 200 150" className={className} fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M46 30 h70 l14 14 v86 h-84 z" fill="var(--mp-paper)" transform="rotate(-6 88 80)" />
      <path d="M56 24 h70 l14 14 v86 h-84 z" fill="var(--mp-paper)" />
      <path d="M126 24 v14 h14" />
      <path d="M70 56 h50 M70 70 h56 M70 84 h38" strokeWidth="1.6" opacity=".55" />
      <circle cx="132" cy="100" r="20" fill="var(--mp-primary-tint)" />
      <path d="M146 114 l18 18" strokeWidth="4" />
      <path d="M124 96 q8 -8 16 0" strokeWidth="1.6" />
      <path d="M24 46 c6 -6 12 6 18 0" />
      <path d="M168 40 l6 -6 m-6 0 l6 6" />
      <path d="M176 76 c-4 -10 8 -14 6 -4 c-2 10 12 8 8 -2" />
    </svg>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card bg-paper px-6 py-10 text-center">
      <SheetsDoodle className="h-28 w-auto" />
      <h3 className="text-md font-bold">{title}</h3>
      {body && <p className="max-w-[52ch] text-sm text-muted">{body}</p>}
      {action}
    </div>
  );
}
