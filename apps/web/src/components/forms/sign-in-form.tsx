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
    const form = e.currentTarget;
    setPending(true);
    setError(undefined);
    const f = new FormData(form);
    const r = await apiPost('/auth/sign-in', { email: f.get('email'), password: f.get('password') });
    if (r.ok) {
      // Keep the button in its loading state until the next page replaces this one (it can take a few seconds).
      router.push(next && /^\/(?!\/)[\w\-./?=&%]*$/.test(next) ? next : '/dashboard');
      router.refresh();
      return;
    }
    setPending(false);
    setError(te(r.code === 'UNAUTHENTICATED' ? 'INVALID_CREDENTIALS' : (r.code as never)));
    // Security: never leave a rejected email/password pair in the form. Clear both and return focus to the email box.
    form.reset();
    form.querySelector<HTMLInputElement>('#email')?.focus();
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
