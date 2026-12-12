'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { apiPost } from '@/lib/api';
import { Field, FormError } from './field';

export function SignInForm() {
  const t = useTranslations('auth');
  const tc = useTranslations('common');
  const te = useTranslations('errors');
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(undefined);
    const f = new FormData(e.currentTarget);
    const r = await apiPost('/auth/sign-in', { email: f.get('email'), password: f.get('password') });
    setPending(false);
    if (r.ok) {
      router.push('/dashboard');
      router.refresh();
    } else setError(te(r.code === 'UNAUTHENTICATED' ? 'INVALID_CREDENTIALS' : (r.code as never)));
  }

  return (
    <form onSubmit={onSubmit} className="max-w-md space-y-4" noValidate>
      <FormError message={error} />
      <Field id="email" name="email" type="email" autoComplete="email" required label={t('email')} />
      <Field id="password" name="password" type="password" autoComplete="current-password" required label={t('password')} />
      <button type="submit" disabled={pending} className="rounded-[var(--mp-radius-md)] bg-primary px-4 py-2 text-white hover:bg-primary-hover disabled:opacity-60">
        {pending ? tc('loading') : tc('signIn')}
      </button>
    </form>
  );
}
