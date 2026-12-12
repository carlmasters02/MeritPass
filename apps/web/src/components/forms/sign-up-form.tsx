'use client';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { apiPost } from '@/lib/api';
import { Field, FormError } from './field';

export function SignUpForm({ initialType }: { initialType: 'student' | 'employer' }) {
  const t = useTranslations('auth');
  const tc = useTranslations('common');
  const te = useTranslations('errors');
  const locale = useLocale();
  const [accountType, setAccountType] = useState(initialType);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(undefined);
    const f = new FormData(e.currentTarget);
    const r = await apiPost('/auth/sign-up', { email: f.get('email'), password: f.get('password'), accountType, locale });
    setPending(false);
    if (r.ok) setDone(true);
    else setError(te(r.code as never));
  }

  if (done) return <p role="status" className="rounded-[var(--mp-radius-md)] bg-primary-50 p-4 text-ink-900">{t('checkEmail')}</p>;
  return (
    <form onSubmit={onSubmit} className="max-w-md space-y-4" noValidate>
      <FormError message={error} />
      <fieldset className="space-y-2">
        <legend className="text-[13px] font-medium text-ink-900">{t('accountType')}</legend>
        {(['student', 'employer'] as const).map((v) => (
          <label key={v} className="mr-6 inline-flex items-center gap-2">
            <input type="radio" name="accountType" value={v} checked={accountType === v} onChange={() => setAccountType(v)} />
            {t(v)}
          </label>
        ))}
        <p className="text-[13px] text-muted">{t('accountTypeLocked')}</p>
      </fieldset>
      <Field id="email" name="email" type="email" autoComplete="email" required label={t('email')} />
      <Field id="password" name="password" type="password" autoComplete="new-password" minLength={10} required label={t('password')} hint={t('passwordHint')} />
      <button type="submit" disabled={pending} className="rounded-[var(--mp-radius-md)] bg-primary px-4 py-2 text-white hover:bg-primary-hover disabled:opacity-60">
        {pending ? tc('loading') : tc('signUp')}
      </button>
    </form>
  );
}
