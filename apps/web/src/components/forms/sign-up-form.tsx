'use client';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { apiPost } from '@/lib/api';
import { Field, FormError } from './field';
import { Button } from '@/components/ui/primitives';
import { cn } from '@/lib/cn';
import { Building2, GraduationCap, MailCheck } from 'lucide-react';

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
    const r = await apiPost('/auth/sign-up', { email: f.get('email'), password: f.get('password'), accountType, locale: accountType === 'employer' ? 'ja' : locale === 'ja' ? 'ja' : 'en' });
    setPending(false);
    if (r.ok) setDone(true);
    else setError(te(r.code as never));
  }

  if (done) return <p role="status" className="flex gap-3 rounded-card bg-positive-tint p-4 text-positive-ink"><MailCheck aria-hidden className="size-5 shrink-0" />{t('checkEmail')}</p>;
  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <FormError message={error} />
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold text-ink">{t('accountType')}</legend>
        <div className="grid grid-cols-2 gap-2">
          {(['student', 'employer'] as const).map((v) => (
            <label key={v} className={cn('flex cursor-pointer flex-col items-center gap-2 rounded-card p-4 text-sm font-semibold text-ink', accountType === v ? 'bg-primary-tint outline-ink' : 'bg-canvas hover:bg-primary-wash')}>
              <input type="radio" name="accountType" value={v} checked={accountType === v} onChange={() => setAccountType(v)} className="sr-only" />
              {v === 'student' ? <GraduationCap aria-hidden className="size-6" /> : <Building2 aria-hidden className="size-6" />}
              {t(v)}
            </label>
          ))}
        </div>
        <p className="text-xs text-muted">{t('accountTypeLocked')}</p>
      </fieldset>
      <Field id="email" name="email" type="email" autoComplete="email" required label={t('email')} />
      <Field id="password" name="password" type="password" autoComplete="new-password" minLength={10} required label={t('password')} hint={t('passwordHint')} />
      <Button type="submit" variant="primary" className="w-full" disabled={pending}>{pending ? tc('loading') : tc('signUp')}</Button>
    </form>
  );
}
