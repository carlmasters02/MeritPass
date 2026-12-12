import { randomBytes } from 'node:crypto';
import { expect, request, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

// Live assessment generation (FR-ASM-01..04, differentiator 1). Runs only with E2E_AI_PROVIDER=aiand.
test.skip(process.env.E2E_AI_PROVIDER !== 'aiand', 'live generation runs only against ai&');

const JD = `Customer Support Associate (Logistics) — Kitanoumi Logistics (fictional)
You will answer customer inquiries about delivery status by phone and email in Japanese, update shipment records in our tracking system, and escalate damaged-parcel claims to the claims team using the standard form. You will also summarize recurring issues in a weekly report for your team lead.
Requirements: Business-level Japanese for customer phone calls. Basic spreadsheet skills. Ability to follow written procedures accurately.
Preferred: Experience in customer service.`;

test('live generation produces a publishable draft', async ({ baseURL }) => {
  const run = randomBytes(4).toString('hex');
  const password = `E2e-${randomBytes(9).toString('base64url')}`;
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const email = `gen-${run}@example.jp`;
  await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { account_type: 'employer' } });
  const ctx = await request.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL!, 'x-forwarded-for': `192.0.2.${Math.floor(Math.random() * 250) + 1}` } });
  const j = async <T>(p: Promise<import('@playwright/test').APIResponse>) => {
    const r = await p; const t = await r.text();
    expect(r.ok(), `${r.url()} ${r.status()} ${t.slice(0, 500)}`).toBe(true);
    return (t ? JSON.parse(t) : {}) as T;
  };
  const wait = async (id: string) => {
    for (let i = 0; i < 240; i++) {
      const op = await j<{ status: string; errorCode: string | null }>(ctx.get(`/api/v1/ai-operations/${id}`));
      if (op.status === 'succeeded' || op.status === 'failed') return op;
      await new Promise((r) => setTimeout(r, 1000));
    }
    throw new Error('timeout');
  };
  await j(ctx.post('/api/v1/auth/sign-in', { data: { email, password } }));
  await j(ctx.post('/api/v1/organizations', { data: { name: `Kitanoumi ${run}` } }));
  const opp = await j<{ id: string }>(ctx.post('/api/v1/opportunities', { data: { title: 'Customer Support Associate', employmentType: 'full_time', roleFamily: 'customer_support', descriptionRaw: JD } }));
  const a = await wait((await j<{ operationId: string }>(ctx.post(`/api/v1/opportunities/${opp.id}/analyses`, { data: {} }))).operationId);
  expect(a.status, `analysis ${a.errorCode}`).toBe('succeeded');
  const o = await j<{ current_requirement_set_id: string }>(ctx.get(`/api/v1/opportunities/${opp.id}`));
  const set = await j<{ id: string; requirements: { id: string; flagged: boolean; ai_flags: string[] }[] }>(ctx.get(`/api/v1/opportunities/${opp.id}/requirement-sets/${o.current_requirement_set_id}`));
  await j(ctx.put(`/api/v1/requirement-sets/${set.id}`, { data: { requirements: set.requirements.filter((r) => r.flagged).map((r) => ({ id: r.id, decision: 'keep_as_requirement', note: 'Phone support is in Japanese.' })) } }));
  await j(ctx.post(`/api/v1/requirement-sets/${set.id}/approve`, { data: {} }));
  const g = await wait((await j<{ operationId: string }>(ctx.post(`/api/v1/opportunities/${opp.id}/assessment-drafts`, { data: { mode: 'ai', targetMinutes: 30 } }))).operationId);
  expect(g.status, `generation ${g.errorCode}`).toBe('succeeded');
  const v = await j<{ id: string }>(ctx.get(`/api/v1/opportunities/${opp.id}/assessment-versions/current`));
  const report = await j<{ ok: boolean; problems: unknown[] }>(ctx.post(`/api/v1/assessment-versions/${v.id}/validate`, { data: {} }));
  expect(report.ok, JSON.stringify(report.problems)).toBe(true);
  await j(ctx.post(`/api/v1/assessment-versions/${v.id}/publish`, { data: {} }));
});
