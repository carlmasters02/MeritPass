'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { apiPost } from '@/lib/api';
import { Field, FormError } from './field';
import { Button } from '@/components/ui/primitives';

export function SignInForm({ next }: { next?: string }) {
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
      router.push(next && /^\/(?!\/)[\w\-./?=&%]*$/.test(next) ? next : '/dashboard');
      router.refresh();
    } else setError(te(r.code === 'UNAUTHENTICATED' ? 'INVALID_CREDENTIALS' : (r.code as never)));
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <FormError message={error} />
      <Field id="email" name="email" type="email" autoComplete="email" required label={t('email')} />
      <Field id="password" name="password" type="password" autoComplete="current-password" required label={t('password')} />
      <Button type="submit" variant="primary" className="w-full" disabled={pending}>{pending ? tc('loading') : tc('signIn')}</Button>
    </form>
  );
}
