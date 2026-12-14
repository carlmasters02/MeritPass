import { randomBytes } from 'node:crypto';
import { expect, request, test, type APIRequestContext } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

// H1 thin slice through the real HTTP API (mock provider by default; E2E_AI_PROVIDER=aiand runs it live):
// create opportunity → analysis → decisions/approve → template assessment → publish → share → apply → attempt →
// submit → evaluation → evidence report → human review → status → student results. Synthetic data only.

const DEMO_JD = `Security Operations Intern — Asanoha Cyber Co., Ltd. (fictional)
You will monitor alerts in our SIEM, triage suspicious emails reported by staff, review authentication logs, and escalate incidents to the on-call analyst following our runbook. You will write short incident notes in our ticketing system and attend a weekly team meeting.
Requirements: Basic knowledge of networking and common attack techniques. Familiarity with Linux command line. JLPT N2 or above. Ability to work 3 days/week for 6 months.
Preferred: Experience with Splunk or Elastic. CTF participation.`;

const run = randomBytes(4).toString('hex');
const PASSWORD = `E2e-${randomBytes(9).toString('base64url')}`;
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

async function makeUser(kind: 'employer' | 'student') {
  const email = `${kind}-${run}@example.jp`;
  const { error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { account_type: kind } });
  if (error) throw error;
  return email;
}

async function signedIn(baseURL: string, email: string) {
  const ctx = await request.newContext({
    baseURL, extraHTTPHeaders: { Origin: baseURL, 'x-forwarded-for': `198.51.100.${Math.floor(Math.random() * 250) + 1}` },
  });
  const r = await ctx.post('/api/v1/auth/sign-in', { data: { email, password: PASSWORD } });
  expect(r.status(), await r.text()).toBe(200);
  return ctx;
}

async function ok<T = Record<string, unknown>>(p: Promise<import('@playwright/test').APIResponse>, status = [200, 201, 202, 204]): Promise<T> {
  const r = await p;
  const body = await r.text();
  expect(status, `${r.url()} → ${r.status()} ${body.slice(0, 400)}`).toContain(r.status());
  return (body ? JSON.parse(body) : {}) as T;
}

async function waitOp(ctx: APIRequestContext, opId: string) {
  for (let i = 0; i < 120; i++) {
    const op = await ok<{ status: string; errorCode: string | null; isMock: boolean }>(ctx.get(`/api/v1/ai-operations/${opId}`));
    if (op.status === 'succeeded' || op.status === 'failed') return op;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('operation timed out');
}

test('H1 thin slice: employer → student → evaluation → human review → results', async ({ baseURL }) => {
  const employer = await signedIn(baseURL!, await makeUser('employer'));
  const student = await signedIn(baseURL!, await makeUser('student'));

  // Employer: org + opportunity
  await ok(employer.post('/api/v1/organizations', { data: { name: `Asanoha Cyber ${run}`, nameJa: '麻の葉サイバー' } }));
  const opp = await ok<{ id: string }>(employer.post('/api/v1/opportunities', {
    data: { title: 'Security Operations Intern', employmentType: 'internship', roleFamily: 'security_ops', descriptionRaw: DEMO_JD },
  }));

  // Analysis (async)
  const { operationId } = await ok<{ operationId: string }>(employer.post(`/api/v1/opportunities/${opp.id}/analyses`, { data: {} }));
  const op = await waitOp(employer, operationId);
  expect(op.status, `analysis ${op.errorCode}`).toBe('succeeded');
  const oppAfter = await ok<{ status: string; current_requirement_set_id: string }>(employer.get(`/api/v1/opportunities/${opp.id}`));
  expect(oppAfter.status).toBe('requirements_review');
  type Req = { id: string; ai_flags: string[]; flagged: boolean; original_text: string };
  const set = await ok<{ id: string; requirements: Req[]; competencies: { id: string }[] }>(
    employer.get(`/api/v1/opportunities/${opp.id}/requirement-sets/${oppAfter.current_requirement_set_id}`));
  const jlpt = set.requirements.find((r) => /JLPT/.test(r.original_text));
  expect(jlpt?.ai_flags, 'JLPT gate is flagged for review (demo step 3)').toContain('language_certificate_gate');

  // Approval is blocked until flagged requirements have decisions (FR-ANL-05)
  const blocked = await employer.post(`/api/v1/requirement-sets/${set.id}/approve`, { data: {} });
  expect(blocked.status()).toBe(422);
  await ok(employer.put(`/api/v1/requirement-sets/${set.id}`, {
    data: {
      requirements: set.requirements.filter((r) => r.flagged).map((r) => r.ai_flags.includes('language_certificate_gate')
        ? { id: r.id, decision: 'assess_instead' }
        : { id: r.id, decision: 'keep_as_requirement', note: 'Confirmed as needed for the role.' }),
    },
  }));
  await ok(employer.post(`/api/v1/requirement-sets/${set.id}/approve`, { data: {} }));

  // Template assessment (T-H.01) → publish → share link
  const draft = await ok<{ versionId: string }>(employer.post(`/api/v1/opportunities/${opp.id}/assessment-drafts`, { data: { mode: 'template' } }));
  const report = await ok<{ ok: boolean; problems: unknown[] }>(employer.post(`/api/v1/assessment-versions/${draft.versionId}/validate`, { data: {} }));
  expect(report.ok, JSON.stringify(report.problems)).toBe(true);
  await ok(employer.post(`/api/v1/assessment-versions/${draft.versionId}/publish`, { data: {} }));
  const link = await ok<{ url: string }>(employer.post(`/api/v1/opportunities/${opp.id}/share-links`, { data: {} }));
  const code = link.url.split('/o/')[1]!;

  // Public page (no session) — allow-listed DTO only
  const anon = await request.newContext({ baseURL });
  const pub = await ok<Record<string, unknown>>(anon.get(`/api/v1/public/opportunities/${code}`));
  expect(JSON.stringify(pub)).not.toMatch(/correct_option_ids|rubric|employer_note|ai_rationale/);
  expect((await anon.get('/api/v1/public/opportunities/AAAAAAAAAAAAAAAAAAAAAA')).status()).toBe(404);

  // Student: identity, application, attempt
  const prev = await ok<{ representations: { kind: string; value: string }[] }>(student.post('/api/v1/identity/preview', { data: { legalName: 'Trần Minh Anh' } }));
  const folded = prev.representations.find((r) => r.kind === 'ascii_folded')!;
  expect(folded.value).toBe('Tran Minh Anh');
  await ok(student.put('/api/v1/me/identity', {
    data: { legalName: 'Trần Minh Anh', representations: [
      { kind: 'ascii_folded', value: folded.value, source: 'deterministic', approved: true },
      { kind: 'katakana', value: 'チャン・ミン・アイン', source: 'user_entered', approved: true },
    ] },
  }));
  const app = await ok<{ applicationId: string; created: boolean }>(student.post('/api/v1/applications', { data: { code } }));
  expect(app.created).toBe(true);
  const again = await ok<{ applicationId: string; created: boolean }>(student.post('/api/v1/applications', { data: { code } }));
  expect(again.applicationId).toBe(app.applicationId);

  type View = { attemptId: string; status: string; remainingSeconds: number; sections: { items: { id: string; type: string; options: { id: string }[] | null; responseLanguagePolicy: string }[] }[] };
  // D-20261214-2: an assessment cannot start without the honesty pledge.
  expect((await student.post(`/api/v1/applications/${app.applicationId}/attempts`, { data: {} })).status()).toBe(422);
  const view = await ok<View>(student.post(`/api/v1/applications/${app.applicationId}/attempts`, { data: { pledge: true } }));
  expect(view.remainingSeconds).toBeGreaterThan(60);
  expect(JSON.stringify(view)).not.toMatch(/correct_option_ids|rubric|keyExplanation/);
  for (const it of view.sections.flatMap((s) => s.items)) {
    const data = it.type.endsWith('_choice')
      ? { revision: 0, selectedOptionIds: [it.options![0]!.id] }
      : { revision: 0, textValue: it.responseLanguagePolicy === 'required:ja'
          ? '送信元IP：203.0.113.45、対象アカウント：backup、時刻：02:15、確認内容：失敗5回の後にログイン成功を確認しました。'
          : 'Source 203.0.113.45 tried several accounts, then logged in as backup at 02:15 and read /etc/shadow. I would check the session activity and other hosts contacted, because this looks like a compromise.' };
    await ok(student.put(`/api/v1/attempts/${view.attemptId}/responses/${it.id}`, { data }));
  }
  const stale = await student.put(`/api/v1/attempts/${view.attemptId}/responses/${view.sections[0]!.items[0]!.id}`, { data: { revision: 0, selectedOptionIds: [] } });
  expect(stale.status(), 'stale revision → 409').toBe(409);

  const early = await student.post(`/api/v1/applications/${app.applicationId}/submit`, { data: {} });
  expect(early.status(), 'submit without consents → 422').toBe(422);
  await ok(student.post(`/api/v1/attempts/${view.attemptId}/submit`, { data: {} }));
  await ok(student.post(`/api/v1/applications/${app.applicationId}/consents`, {
    data: { kinds: ['terms', 'privacy', 'share_with_employer', 'ai_assisted_evaluation'], policyVersion: '2026-12.1' },
  }));
  await ok(student.post(`/api/v1/applications/${app.applicationId}/submit`, { data: {} }));
  expect((await student.get(`/api/v1/applications/${app.applicationId}/results`)).status(), 'no results before review').toBe(404);

  // Employer: wait for evaluation, then human review
  type Score = { id: string; flags: string[]; source: string; superseded_by: string | null; confirmed_at: string | null };
  type Review = { evaluation: { id: string; status: string } | null; competencies: { competency_id: string; items: { scores: Score[] }[] }[]; application: { identity_snapshot: { legalName: string } } };
  let review: Review | null = null;
  for (let i = 0; i < 120; i++) {
    review = await ok<Review>(employer.get(`/api/v1/employer/applications/${app.applicationId}`));
    if (review.evaluation && ['completed', 'partial', 'failed'].includes(review.evaluation.status)) break;
    await new Promise((r) => setTimeout(r, 1000));
  }
  expect(['completed', 'partial']).toContain(review!.evaluation!.status);
  expect(review!.application.identity_snapshot.legalName, 'legal name verbatim (S-5)').toBe('Trần Minh Anh');
  const evalId = review!.evaluation!.id;

  await ok(employer.post(`/api/v1/employer/applications/${app.applicationId}/status`, { data: { to: 'under_review' } }));
  const early2 = await employer.post(`/api/v1/employer/applications/${app.applicationId}/status`, { data: { to: 'interview_invited' } });
  expect(early2.status(), 'decision before human review → 409').toBe(409);

  for (const c of review!.competencies) {
    const notViewed = await employer.put(`/api/v1/evaluations/${evalId}/competencies/${c.competency_id}/review`, { data: { outcome: 'consistent_with_evidence' } });
    expect(notViewed.status(), 'review before opening evidence → 409').toBe(409);
    await ok(employer.post(`/api/v1/evaluations/${evalId}/competencies/${c.competency_id}/evidence-viewed`, { data: {} }));
    await ok(employer.put(`/api/v1/evaluations/${evalId}/competencies/${c.competency_id}/review`, { data: { outcome: 'consistent_with_evidence' } }));
    for (const sc of c.items.flatMap((i) => i.scores)) {
      if (sc.flags.length && !sc.superseded_by && !sc.confirmed_at && sc.source !== 'human_override') {
        await ok(employer.post(`/api/v1/evaluations/${evalId}/criteria/${sc.id}/confirm`, { data: { reasonCode: 'evidence_supports_level' } }));
      }
    }
  }
  await ok(employer.post(`/api/v1/evaluations/${evalId}/complete-review`, { data: { attested: true, summary: 'Reviewed each competency.' } }));
  await ok(employer.post(`/api/v1/employer/applications/${app.applicationId}/status`, { data: { to: 'interview_invited' } }));

  // Student: results released automatically after human review (FR-RES-01)
  const results = await ok<{ competencies: { level: string }[] }>(student.get(`/api/v1/applications/${app.applicationId}/results`));
  expect(results.competencies.length).toBeGreaterThan(0);
});
