'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { apiPost } from '@/lib/api';
import { Field, FormError } from './field';
import { Button } from '@/components/ui/primitives';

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
    if (r.ok) { router.push('/employer'); router.refresh(); return; } // stay in loading state until navigation
    setPending(false);
    setError(te(r.code as never));
  }
  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <FormError message={error} />
      <Field id="name" name="name" required maxLength={160} label={t('name')} />
      <Field id="nameJa" name="nameJa" maxLength={160} label={t('nameJa')} />
      <Field id="website" name="website" type="url" label={t('website')} />
      <Button type="submit" variant="primary" className="w-full" disabled={pending}>{t('create')}</Button>
    </form>
  );
}
