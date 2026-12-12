'use client';
import { useRouter } from '@/i18n/navigation';
import { apiPost } from '@/lib/api';
import { cn } from '@/lib/cn';

export function SignOutButton({ label, icon, compact }: { label: string; icon?: React.ReactNode; compact?: boolean }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={cn('rounded-control text-sm font-semibold text-ink hover:bg-primary-wash',
        compact ? 'px-2.5 py-1.5' : 'flex w-full flex-col items-center gap-1.5 px-2 py-3')}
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
