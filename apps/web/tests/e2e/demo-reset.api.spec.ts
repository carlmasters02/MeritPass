import { expect, request, test } from '@playwright/test';

// FR-ADM-02 / §2A.5(2): demo reset completes in ≤ 30 s, is repeatable, and produces the §35.2 scenario.
test('demo reset seeds the demo scenario in ≤ 30 s and is repeatable', async ({ baseURL }) => {
  test.skip(!process.env.DEMO_PASSWORD, 'DEMO_PASSWORD not configured');
  const sys = await request.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL!, Authorization: `Bearer ${process.env.CRON_SECRET}` } });
  type R = { seedVersion: string; durationMs: number; evaluationIds: string[]; prebuiltShareUrl: string; accounts: { email: string; type: string }[] };
  let r: R | null = null;
  for (let i = 0; i < 2; i++) {
    const t0 = Date.now();
    const res = await sys.post('/api/v1/admin/demo/reset', { data: { confirm: 'RESET DEMO' } });
    expect(res.status(), await res.text()).toBe(200);
    r = (await res.json()) as R;
    expect(Date.now() - t0, 'reset ≤ 30 s').toBeLessThan(30_000);
  }
  expect(r!.evaluationIds).toHaveLength(3);
  const bad = await sys.post('/api/v1/admin/demo/reset', { data: { confirm: 'nope' } });
  expect(bad.status()).toBe(422);

  const signIn = async (email: string) => {
    const ctx = await request.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL!, 'x-forwarded-for': `203.0.113.${Math.floor(Math.random() * 250) + 1}` } });
    const s = await ctx.post('/api/v1/auth/sign-in', { data: { email, password: process.env.DEMO_PASSWORD } });
    expect(s.status(), `${email} sign-in`).toBe(200);
    return ctx;
  };
  const sato = await signIn('sato.haruka@asanoha.example.jp');
  const opps = (await (await sato.get('/api/v1/opportunities')).json()) as { items: { id: string; title: string; status: string }[] };
  expect(opps.items.map((o) => o.status).sort()).toEqual(['draft', 'published']);
  const pre = opps.items.find((o) => o.status === 'published')!;
  let applicants: { id: string; legalName: string; evaluation: { status: string } | null }[] = [];
  for (let i = 0; i < 60; i++) {
    applicants = ((await (await sato.get(`/api/v1/opportunities/${pre.id}/applications`)).json()) as { items: typeof applicants }).items;
    if (applicants.length === 3 && applicants.every((a) => a.evaluation && ['completed', 'partial'].includes(a.evaluation.status))) break;
    await new Promise((res) => setTimeout(res, 1000));
  }
  expect(applicants.map((a) => a.legalName).sort()).toEqual(['Kalinda', 'María José García-Núñez', 'Trần Minh Anh']);
  expect(applicants.every((a) => a.evaluation && ['completed', 'partial'].includes(a.evaluation.status))).toBe(true);

  const anon = await request.newContext({ baseURL });
  const code = r!.prebuiltShareUrl.split('/o/')[1]!;
  expect((await anon.get(`/api/v1/public/opportunities/${code}`)).status()).toBe(200);

  const anh = await signIn('anh@students.example.jp');
  const mine = (await (await anh.get('/api/v1/applications')).json()) as { items: { status: string; resultsReleased: boolean }[] };
  expect(mine.items).toHaveLength(1);
  expect(mine.items[0]!.resultsReleased).toBe(false);
});
