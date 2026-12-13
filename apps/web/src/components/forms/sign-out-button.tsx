'use client';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from '@/i18n/navigation';
import { apiPost } from '@/lib/api';
import { cn } from '@/lib/cn';

/**
 * Sign out with a short, deliberate transition: a full-screen "Signing out…" panel fades in (with the mark and a
 * moving bar) and stays at least ~0.5 s, then the public page fades in. Reduced motion keeps the steps, not the motion.
 */
export function SignOutButton({ label, leavingLabel, icon, compact, onDark }: { label: string; leavingLabel: string; icon?: React.ReactNode; compact?: boolean; onDark?: boolean }) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  return (
    <>
      <button
        type="button"
        disabled={leaving}
        className={cn('rounded-control text-sm font-semibold transition',
          onDark ? 'text-sidebar-text hover:bg-sidebar-raise hover:text-on-primary' : 'text-ink hover:bg-primary-wash',
          compact ? 'px-2.5 py-1.5' : 'flex w-full items-center gap-3 px-3.5 py-2.5')}
        onClick={async () => {
          setLeaving(true);
          await Promise.all([apiPost('/auth/sign-out', {}), new Promise((r) => setTimeout(r, 550))]);
          router.push('/');
          router.refresh();
        }}
      >
        {icon}<span>{label}</span>
      </button>
      {leaving && createPortal(
        <div role="status" aria-live="polite" className="mp-fade-in fixed inset-0 z-[60] grid place-items-center bg-page/95 backdrop-blur-sm">
          <div className="mp-rise flex flex-col items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- decorative mark inside a transient overlay */}
            <img src="/brand/mp-mark-black.png" alt="" className="h-16 w-auto" />
            <p className="text-md font-semibold text-ink">{leavingLabel}</p>
            <span aria-hidden className="relative block h-1 w-28 overflow-hidden rounded-full bg-primary-tint">
              <span className="mp-slide absolute inset-y-0 left-0 w-1/2 rounded-full bg-primary" />
            </span>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
