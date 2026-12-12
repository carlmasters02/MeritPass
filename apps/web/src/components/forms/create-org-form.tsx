'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { apiPost } from '@/lib/api';
import { Field, FormError } from './field';

export function CreateOrgForm() {
  const t = useTranslations('org');
  const te = useTranslations('errors');
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    const f = new FormData(e.currentTarget);
    const opt = (k: string) => (String(f.get(k) ?? '').trim() || undefined);
    const r = await apiPost('/organizations', { name: f.get('name'), nameJa: opt('nameJa'), website: opt('website') });
    setPending(false);
    if (r.ok) { router.push('/employer'); router.refresh(); } else setError(te(r.code as never));
  }
  return (
    <form onSubmit={onSubmit} className="max-w-md space-y-4" noValidate>
      <FormError message={error} />
      <Field id="name" name="name" required maxLength={160} label={t('name')} />
      <Field id="nameJa" name="nameJa" maxLength={160} label={t('nameJa')} />
      <Field id="website" name="website" type="url" label={t('website')} />
      <button type="submit" disabled={pending} className="rounded-[var(--mp-radius-md)] bg-primary px-4 py-2 text-white hover:bg-primary-hover disabled:opacity-60">{t('create')}</button>
    </form>
  );
}
