'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { CircleCheck, Save, Sparkles } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { apiPost } from '@/lib/api';
import { Button, Card } from '@/components/ui/primitives';
import { Field, FormError, Select, TextArea } from '@/components/ui/form';

const FAMILIES = ['security_ops', 'software_dev', 'data', 'customer_support', 'manufacturing_qa', 'hospitality', 'general'] as const;
const TYPES = ['internship', 'new_graduate', 'full_time', 'part_time', 'contract'] as const;
// Per-box limits. The server checks the joined text (200–20,000 characters, CreateOpportunityInput); with these limits
// the description alone meets the minimum, and the two boxes plus the "Requirements:" heading always fit the maximum.
const DESC_MIN = 200;
const DESC_MAX = 16000;
const REQS_MAX = 3900;

/** Design brief screen 2: one centered form card. Description and requirements boxes are joined verbatim
 * (requirements under a "Requirements:" heading) so the analysis can quote the employer's own words. */
export function NewOpportunityForm() {
  const t = useTranslations('newOpp');
  const te = useTranslations('errors');
  const router = useRouter();
  const [pending, setPending] = useState<null | 'draft' | 'analyze'>(null);
  const [error, setError] = useState<string | null>(null);
  const [desc, setDesc] = useState('');
  const [reqs, setReqs] = useState('');
  const full = [desc.trim(), reqs.trim() ? `Requirements:\n${reqs.trim()}` : ''].filter(Boolean).join('\n\n');
  const descLen = desc.trim().length;
  const descLeft = Math.max(0, DESC_MIN - descLen);
  const tooShort = descLeft > 0;

  async function submit(form: HTMLFormElement, mode: 'draft' | 'analyze') {
    if (!form.reportValidity()) return;
    setPending(mode); setError(null);
    const f = new FormData(form);
    const opt = (k: string) => { const v = String(f.get(k) ?? '').trim(); return v || undefined; };
    const r = await apiPost<{ id: string }>('/opportunities', {
      title: String(f.get('title') ?? '').trim(), employmentType: f.get('employmentType'), roleFamily: f.get('roleFamily'),
      department: opt('department'), locationText: opt('locationText'), workStyle: opt('workStyle'), compensationText: opt('compensationText'),
      descriptionRaw: full,
    });
    if (!r.ok) { setPending(null); setError(te(r.code as never)); return; }
    if (mode === 'draft') { router.push(`/employer/opportunities/${r.data.id}`); return; }
    const a = await apiPost<{ operationId: string }>(`/opportunities/${r.data.id}/analyses`, {});
    router.push(`/employer/opportunities/${r.data.id}/requirements${a.ok ? `?op=${a.data.operationId}` : ''}`);
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(e.currentTarget, 'analyze'); }} className="mx-auto max-w-3xl" noValidate>
      <Card className="space-y-6 p-6 outline-ink sm:p-8">
        <FormError message={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field id="title" name="title" label={t('jobTitle')} required minLength={2} maxLength={160} /></div>
          <Select id="roleFamily" name="roleFamily" label={t('roleFamily')} hint={t('roleFamilyHint')} defaultValue="security_ops">
            {FAMILIES.map((x) => <option key={x} value={x}>{t(`family.${x}`)}</option>)}
          </Select>
          <Field id="department" name="department" label={t('department')} optional={t('optional')} maxLength={120} />
          <Field id="locationText" name="locationText" label={t('location')} optional={t('optional')} maxLength={160} />
          <Select id="workStyle" name="workStyle" label={t('workStyle')} defaultValue="">
            <option value="">{t('notSpecified')}</option>
            <option value="onsite">{t('style.onsite')}</option><option value="hybrid">{t('style.hybrid')}</option><option value="remote">{t('style.remote')}</option>
          </Select>
          <Field id="compensationText" name="compensationText" label={t('compensation')} optional={t('optional')} maxLength={300} />
          <Select id="employmentType" name="employmentType" label={t('employmentType')} defaultValue="internship">
            {TYPES.map((x) => <option key={x} value={x}>{t(`type.${x}`)}</option>)}
          </Select>
        </div>
        <div className="space-y-1.5">
          <TextArea id="descriptionRaw" label={t('description')} hint={t('descriptionHint')} required minLength={DESC_MIN} maxLength={DESC_MAX}
            value={desc} onChange={(e) => setDesc(e.target.value)} className="min-h-64" />
          <p id="descriptionRaw-count" aria-live="polite" className={tooShort ? 'text-xs text-muted' : 'flex items-center gap-1.5 text-xs font-semibold text-positive-ink'}>
            {!tooShort && <CircleCheck aria-hidden className="size-3.5" />}{t('descCount', { n: descLen, left: descLeft, min: DESC_MIN })}
          </p>
        </div>
        <div className="space-y-1.5">
          <TextArea id="requirements" label={t('requirements')} hint={t('requirementsHint')} optional={t('optional')} maxLength={REQS_MAX}
            value={reqs} onChange={(e) => setReqs(e.target.value)} className="min-h-36" />
          <p id="requirements-count" aria-live="polite" className="text-xs text-muted">{t('reqsCount', { n: reqs.trim().length, max: REQS_MAX })}</p>
        </div>
        <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-end">
          <p className="text-xs text-muted sm:mr-auto sm:max-w-[40ch]">{t('aiNote')}</p>
          <Button type="button" variant="secondary" disabled={!!pending || tooShort} onClick={(e) => submit(e.currentTarget.form!, 'draft')}>
            <Save aria-hidden className="size-4" />{pending === 'draft' ? t('saving') : t('saveDraft')}
          </Button>
          <Button type="submit" variant="primary" disabled={!!pending || tooShort}>
            <Sparkles aria-hidden className="size-4" />{pending === 'analyze' ? t('analyzing') : t('submit')}
          </Button>
        </div>
      </Card>
    </form>
  );
}
