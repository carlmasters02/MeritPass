import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

// Full browser run-through of both portals (mock AI by default):
// employer (Japanese UI) imports a JD → decides flagged barriers → approves → generates + publishes → shares;
// student (English UI) applies from the link → name → timed assessment → consents → submits;
// employer reviews evidence per competency → completes human review → invites; student sees released results.
// Also: portal separation, locale rules, and axe (zero serious/critical) on every screen visited (S-2).

const ja = JSON.parse(readFileSync(new URL('../../messages/ja.json', import.meta.url), 'utf8'));
const en = JSON.parse(readFileSync(new URL('../../messages/en.json', import.meta.url), 'utf8'));
const vi = JSON.parse(readFileSync(new URL('../../messages/vi.json', import.meta.url), 'utf8'));
const JD = `Security Operations Intern (UI test)
You will monitor alerts in our SIEM, triage suspicious emails reported by staff, review authentication logs, and escalate incidents to the on-call analyst following our runbook. You will write short incident notes in our ticketing system.
Requirements: Basic knowledge of networking and common attack techniques. JLPT N2 or above. Résumés must be submitted in Japanese.`;

const violations: string[] = [];
async function a11y(page: Page, name: string) {
  await page.waitForLoadState('networkidle');
  let r;
  try { r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze(); }
  catch { await page.waitForLoadState('networkidle'); r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze(); }
  for (const v of r.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical')) {
    violations.push(`${name}: ${v.id} (${v.impact}) ${v.nodes.slice(0, 2).map((n) => `${n.target.join(' ')} — ${(n.any[0]?.message ?? '').slice(0, 160)}`).join(' | ')}`);
  }
}
const settle = (page: Page) => page.waitForLoadState('networkidle');

test.describe.configure({ mode: 'serial' });

test('employer and student portals, end to end in the browser', async ({ browser, baseURL }) => {
  test.setTimeout(420_000);
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  // Fresh synthetic accounts for this run.
  const run = randomBytes(4).toString('hex');
  const pw = `Ui-${randomBytes(9).toString('base64url')}`;
  const empEmail = `emp-ui-${run}@example.jp`;
  const stuEmail = `stu-ui-${run}@example.jp`;
  await admin.auth.admin.createUser({ email: empEmail, password: pw, email_confirm: true, user_metadata: { account_type: 'employer', locale: 'ja' } });
  await admin.auth.admin.createUser({ email: stuEmail, password: pw, email_confirm: true, user_metadata: { account_type: 'student' } });
  const ip = () => ({ 'x-forwarded-for': `198.51.100.${Math.floor(Math.random() * 250) + 1}` });

  // ---------- Employer (Japanese by default) ----------
  const ec = await browser.newContext({ baseURL, locale: 'ja-JP', extraHTTPHeaders: ip() });
  const e = await ec.newPage();
  await e.goto('/ja/auth/sign-in');
  await a11y(e, 'sign-in');
  await e.fill('#email', empEmail);
  await e.fill('#password', pw);
  await e.getByRole('button', { name: ja.common.signIn }).click();
  await e.waitForURL(/\/ja\/employer\/onboarding/);
  await e.fill('#name', `UI Test Co ${run}`);
  await e.getByRole('button', { name: ja.org.create }).click();
  await e.waitForURL(/\/ja\/employer$/);
  await settle(e);
  await a11y(e, 'employer dashboard');

  await e.getByRole('link', { name: ja.shell.newOpportunity }).first().click();
  await e.waitForURL(/opportunities\/new/);
  await e.fill('#title', 'Security Operations Intern (UI test)');
  await e.fill('#descriptionRaw', JD);
  await a11y(e, 'new opportunity');
  await e.getByRole('button', { name: ja.newOpp.submit }).click();
  await e.waitForURL(/\/requirements/);
  await expect(e.getByText(ja.req.decisionLegend).first()).toBeVisible({ timeout: 90_000 });
  await settle(e);
  await a11y(e, 'requirements');
  // The Japanese-only résumé condition and the JLPT gate are both flagged (code guarantee).
  const cards = e.locator('li[id^="req-"]');
  await expect(cards.filter({ hasText: 'JLPT' })).toHaveCount(1);
  await expect(cards.filter({ hasText: 'Résumés' })).toHaveCount(1);
  for (let i = 0; i < await cards.count(); i++) {
    const card = cards.nth(i);
    if ((await card.innerText()).includes('Résumés')) {
      await card.getByLabel(new RegExp(ja.req.decision.remove.label)).check();
      await card.locator('textarea').fill('英語の履歴書も受け付けます。');
    } else {
      await card.getByLabel(new RegExp(ja.req.decision.assess_instead.label)).check();
    }
  }
  await e.getByRole('button', { name: ja.req.approve }).click();
  await e.waitForURL(/\/assessment/);
  await e.getByRole('button', { name: ja.asm.generate }).click();
  await expect(e.getByRole('button', { name: ja.asm.publish })).toBeVisible({ timeout: 120_000 });
  await settle(e);
  // D-20261214-2: the employer's AI-tools rule (default: not allowed) can be changed while the version is a draft.
  await expect(e.getByRole('radio', { name: ja.asm.aiPolicy.not_allowed })).toBeChecked();
  await a11y(e, 'assessment editor');
  await e.getByRole('button', { name: ja.asm.publish }).click();
  await e.waitForURL(/\/share/);
  await e.getByRole('button', { name: ja.share.create }).click();
  const url = (await e.locator('code').first().innerText()).trim();
  const code = url.split('/o/')[1]!;
  await a11y(e, 'share');

  // Employer screens are EN/JA only: another language falls back to Japanese.
  await e.goto('/vi/employer');
  await e.waitForURL(/\/ja\/employer$/);
  // Portal separation: employers cannot open the student portal.
  await e.goto('/ja/student');
  await e.waitForURL(/\/ja\/employer$/);

  // ---------- Student (English first) ----------
  const sc = await browser.newContext({ baseURL, extraHTTPHeaders: ip() });
  const s = await sc.newPage();
  await s.goto(`/en/o/${code}`);
  await expect(s.getByRole('heading', { level: 1 })).toContainText('Security Operations Intern');
  await expect(s.getByText('JLPT')).toHaveCount(0); // decided "assess instead": not shown as a requirement
  await a11y(s, 'public opportunity');
  await s.getByRole('link', { name: en.pub.haveAccount }).click();
  await s.fill('#email', stuEmail);
  await s.fill('#password', pw);
  await s.getByRole('button', { name: en.common.signIn }).click();
  await s.waitForURL(new RegExp(`/o/${code}`));
  await s.getByRole('button', { name: en.pub.apply }).click();
  await s.waitForURL(/\/student\/applications\/[0-9a-f-]+$/);
  const appUrl = s.url();
  await settle(s);
  await a11y(s, 'application hub');
  await s.getByRole('link', { name: en.student.hub.addName }).click();
  await s.fill('#legalName', 'María José García-Núñez');
  await s.getByRole('checkbox', { name: /Maria Jose Garcia-Nunez/ }).check();
  await s.fill('#katakana', 'まりあ・ほせ');
  await expect(s.getByText(/マリア・ホセ/).first()).toBeVisible(); // hiragana → katakana by deterministic code
  await a11y(s, 'identity');
  await s.getByRole('button', { name: en.student.id.saveContinue }).click();
  await s.waitForURL(appUrl);
  await expect(s.getByText(en.integrity.aiNotAllowed)).toBeVisible();
  await expect(s.getByRole('button', { name: en.student.hub.start })).toBeDisabled(); // pledge first (D-20261214-2)
  await s.locator('#pledge').check();
  await s.getByRole('button', { name: en.student.hub.start }).click();
  await s.waitForURL(/\/student\/attempts\//);
  await settle(s);
  await a11y(s, 'assessment player');
  const fields = s.locator('fieldset');
  for (let i = 0; i < await fields.count(); i++) {
    const f = fields.nth(i);
    if (await f.locator('textarea').count()) await f.locator('textarea').fill('203.0.113.45 tried several accounts and then logged in as backup. I would check the session and escalate to the on-call analyst.');
    else await f.locator('input').first().check();
  }
  await expect(s.getByText(en.player.saved)).toBeVisible({ timeout: 15_000 });
  await s.getByRole('button', { name: en.player.finish }).first().click();
  await s.getByRole('button', { name: en.player.submit }).click();
  await s.waitForURL(appUrl);
  // Each consent links to the document it refers to, in a new tab so the application in progress is kept.
  for (const [name, href] of [[en.legal.consent.readTerms, '/en/legal/terms'], [en.legal.consent.readPrivacy, '/en/legal/privacy'], [en.legal.consent.readAi, '/en/legal/ai']]) {
    const link = s.locator('fieldset').getByRole('link', { name: new RegExp(name) });
    await expect(link).toHaveAttribute('href', href);
    await expect(link).toHaveAttribute('target', '_blank');
  }
  await a11y(s, 'consents');
  for (const c of ['terms', 'privacy', 'share_with_employer', 'ai_assisted_evaluation']) await s.locator(`#c-${c}`).check();
  await s.getByRole('button', { name: en.student.hub.submit }).click();
  await expect(s.getByText(en.student.hub.submittedTitle)).toBeVisible({ timeout: 30_000 });
  // Portal separation: students cannot open employer screens; results stay hidden before human review.
  await s.goto('/en/employer');
  await s.waitForURL(/\/en\/student$/);
  const appId = appUrl.split('/').pop()!;
  await s.goto(`/en/student/applications/${appId}/results`);
  await expect(s.getByText(en.results.notYetTitle)).toBeVisible();

  // ---------- Employer review ----------
  await e.goto('/ja/employer/applicants');
  await e.getByRole('link', { name: /María José García-Núñez/ }).click();
  await e.waitForURL(/\/employer\/applications\//);
  for (let i = 0; i < 30 && !(await e.locator('button[aria-controls^="c-"]').count()); i++) { await e.waitForTimeout(1500); await e.reload(); }
  await settle(e);
  await a11y(e, 'evidence review');
  // Interview follow-up questions, anchored on the candidate's own words (employer only).
  await e.getByRole('button', { name: ja.interviewGuide.draft }).click();
  await expect(e.getByRole('button', { name: ja.interviewGuide.redraft })).toBeVisible({ timeout: 60_000 });
  await expect(e.locator('#interview-guide').locator('xpath=ancestor::section[1]').locator('ol > li').first()).toBeVisible();
  await a11y(e, 'interview questions');
  const comps = e.locator('button[aria-controls^="c-"]');
  const n = await comps.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    const btn = e.locator('button[aria-controls^="c-"]').nth(i);
    if ((await btn.getAttribute('aria-expanded')) !== 'true') await btn.click();
    await settle(e);
    const region = e.locator(`#${await btn.getAttribute('aria-controls')}`);
    // `settle` does not wait for in-flight fetches. While a previous action is pending the criterion controls are
    // hidden, so wait until the save button is enabled (evidence view recorded, nothing pending) before looking for flags.
    const save = region.getByRole('button', { name: new RegExp(`${ja.review.saveReview}|${ja.review.updateReview}`) });
    await expect(save).toBeEnabled({ timeout: 30_000 });
    const confirmLevel = region.getByRole('button', { name: ja.review.confirmLevel });
    for (let left = await confirmLevel.count(); left > 0; left--) {
      await confirmLevel.first().click();
      // exact: the submit label ("レベルを確定") is a substring of the toggle label ("このレベルを確定")
      await region.getByRole('button', { name: ja.review.confirmThis, exact: true }).click();
      await expect(confirmLevel).toHaveCount(left - 1, { timeout: 30_000 }); // the refreshed data shows it confirmed
      await expect(save).toBeEnabled({ timeout: 30_000 });
    }
    await save.click();
    // Wait until the review is actually recorded (the button becomes "Update review"), not just until it is clickable.
    await expect(region.getByRole('button', { name: ja.review.updateReview, exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(save).toBeEnabled({ timeout: 30_000 });
  }
  await expect(e.locator('#attest')).toBeEnabled({ timeout: 30_000 });
  await e.locator('#attest').check();
  await e.getByRole('button', { name: ja.review.complete }).click();
  await expect(e.getByText(ja.review.released)).toBeVisible({ timeout: 15_000 });
  await e.getByRole('button', { name: ja.review.decide.interview_invited }).click();
  await settle(e);
  await expect(e.getByText(ja.review.status.interview_invited).first()).toBeVisible({ timeout: 30_000 }); // status update can take seconds on a slow local stack

  // ---------- Every employer sidebar page renders (with data present) ----------
  for (const path of ['/ja/employer', '/ja/employer/opportunities', '/ja/employer/applicants', '/ja/employer/assessments', '/ja/employer/company', '/ja/employer/search?q=Security']) {
    const resp = await e.goto(path);
    expect(resp?.status(), path).toBe(200);
    await expect(e.getByRole('img', { name: 'meritPass' }).first()).toBeVisible();
    await a11y(e, `sidebar ${path}`);
  }

  // ---------- Student sees released results ----------
  await s.goto('/en/student');
  await s.getByRole('link', { name: en.student.dash.next.results }).click();
  await expect(s.getByRole('heading', { name: en.results.byCompetency })).toBeVisible();
  await a11y(s, 'results');
  // Another student language renders the same page.
  await s.goto(`/vi/student/applications/${appId}/results`);
  await expect(s.locator('html')).toHaveAttribute('lang', 'vi');

  // Policies: every document in English and Japanese, and a student language that falls back to English with a note.
  for (const path of ['/en/legal', '/en/legal/terms', '/en/legal/privacy', '/en/legal/accessibility', '/en/legal/ai', '/ja/legal/privacy', '/vi/legal/terms']) {
    await s.goto(path);
    await expect(s.getByRole('heading', { level: 1 })).toBeVisible();
    await a11y(s, `legal ${path}`);
  }
  await expect(s.getByText(vi.legal.englishOnly)).toBeVisible();

  expect(violations, violations.join('\n')).toEqual([]);
});
