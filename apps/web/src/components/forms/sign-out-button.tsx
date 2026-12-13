'use client';
import { useRouter } from '@/i18n/navigation';
import { apiPost } from '@/lib/api';
import { cn } from '@/lib/cn';

export function SignOutButton({ label, icon, compact, onDark }: { label: string; icon?: React.ReactNode; compact?: boolean; onDark?: boolean }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={cn('rounded-control text-sm font-semibold transition',
        onDark ? 'text-sidebar-text hover:bg-sidebar-raise hover:text-on-primary' : 'text-ink hover:bg-primary-wash',
        compact ? 'px-2.5 py-1.5' : 'flex w-full items-center gap-3 px-3.5 py-2.5')}
      onClick={async () => {
        await apiPost('/auth/sign-out', {});
        router.push('/');
        router.refresh();
      }}
    >
      {icon}<span>{label}</span>
    </button>
  );
}
