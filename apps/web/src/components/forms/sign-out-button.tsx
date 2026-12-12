'use client';
import { useRouter } from '@/i18n/navigation';
import { apiPost } from '@/lib/api';

export function SignOutButton({ label }: { label: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="text-primary underline"
      onClick={async () => {
        await apiPost('/auth/sign-out', {});
        router.push('/');
        router.refresh();
      }}
    >
      {label}
    </button>
  );
}
