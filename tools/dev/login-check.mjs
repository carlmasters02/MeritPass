#!/usr/bin/env node
// Proves demo login works end to end against a running app (cross-platform, no dependencies):
// for every demo account, sign in through the app's own sign-in API, then load the session with the returned cookie.
// Usage: pnpm demo:check [base URL]   (default: APP_BASE_URL from .env, else http://localhost:3000)
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** Reads KEY=VALUE lines from the repo's .env (no expansion). */
export function readEnv() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return {};
  const env = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return env;
}

export const ACCOUNTS = [
  { role: 'Employer', email: 'sato.haruka@asanoha.example.jp', type: 'employer' },
  { role: 'Employer', email: 'hr@kitanoumi.example.jp', type: 'employer' },
  { role: 'Student', email: 'anh@students.example.jp', type: 'student' },
  { role: 'Student', email: 'kalinda@students.example.jp', type: 'student' },
  { role: 'Student', email: 'maria@students.example.jp', type: 'student' },
  { role: 'Admin', email: 'admin@meritpass.example.jp', type: 'admin' },
];

/** Returns { ok, results, fatal }. Uses its own client address so it never uses up the browser's sign-in allowance. */
export async function checkLogins(base, password) {
  const ip = `203.0.113.${1 + (randomBytes(1)[0] % 250)}`;
  const results = [];
  for (const a of ACCOUNTS) {
    let r;
    try {
      r = await fetch(`${base}/api/v1/auth/sign-in`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: base, 'x-forwarded-for': ip },
        body: JSON.stringify({ email: a.email, password }),
      });
    } catch {
      return { ok: false, results, fatal: `The app is not reachable at ${base}. Start it with: pnpm demo:up` };
    }
    let ok = false; let why = '';
    if (r.status === 200) {
      const cookie = (r.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
      const me = await fetch(`${base}/api/v1/me`, { headers: { cookie } });
      const body = me.status === 200 ? await me.json() : null;
      ok = body?.accountType === a.type;
      why = ok ? `signed in as ${a.type}` : `signed in, but the session did not load (HTTP ${me.status})`;
    } else if (r.status === 401) {
      why = 'wrong password or account missing: run pnpm demo:up (it recreates the accounts with the password shown below)';
    } else if (r.status === 429) {
      why = 'too many sign-in attempts from this computer: wait 15 minutes or run pnpm demo:up';
    } else {
      why = `sign-in failed (HTTP ${r.status}): see .demo-server.log`;
    }
    results.push({ ...a, ok, why });
  }
  return { ok: results.every((x) => x.ok), results };
}

/** Signs in through the app's API and returns the session cookie (or null). */
export async function signIn(base, email, password, ip = `203.0.113.${1 + (randomBytes(1)[0] % 250)}`) {
  try {
    const r = await fetch(`${base}/api/v1/auth/sign-in`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base, 'x-forwarded-for': ip }, body: JSON.stringify({ email, password }) });
    return r.ok ? (r.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ') : null;
  } catch { return null; }
}

/**
 * Which AI scored the CURRENT demo data, read from each demo application's own evaluation records
 * (provider + model of the AI calls made for that evaluation). Exact: older calls cannot be confused with new ones.
 * Returns { evaluations, done, failed, providers: { aiand?: model, mock?: model, recorded?: model } } or null.
 */
export async function demoScoringProvenance(base, password) {
  const cookie = await signIn(base, 'sato.haruka@asanoha.example.jp', password);
  if (!cookie) return null;
  const get = async (u) => { const r = await fetch(base + u, { headers: { cookie } }).catch(() => null); return r?.ok ? r.json() : null; };
  const out = { evaluations: 0, done: 0, failed: 0, providers: {} };
  for (const o of (await get('/api/v1/opportunities'))?.items ?? []) {
    for (const a of (await get(`/api/v1/opportunities/${o.id}/applications`))?.items ?? []) {
      const r = await get(`/api/v1/employer/applications/${a.id}`);
      if (!r?.evaluation) continue;
      out.evaluations++;
      if (['completed', 'partial', 'failed'].includes(r.evaluation.status)) out.done++;
      if (r.evaluation.status === 'failed') out.failed++;
      for (const p of r.aiProvenance ?? []) out.providers[p.provider] = [...new Set([...(out.providers[p.provider]?.split(' + ').filter(Boolean) ?? []), p.model ?? ''])].filter(Boolean).join(' + ');
    }
  }
  return out;
}

/** Plain-language verdict about live AI vs mock, from demoScoringProvenance. */
export function aiVerdict(prov) {
  if (!prov || prov.evaluations === 0) return null;
  if (prov.done < prov.evaluations) return null;
  const p = prov.providers;
  if (p.aiand && !p.mock && !p.recorded) return `AI: LIVE ai& (${p.aiand}). Verified from the app's records: the ${prov.evaluations} sample applications were scored by ai&. Screens show "Generated by ai&".`;
  if (p.mock && !p.aiand) return `AI: OFFLINE MOCK. Verified from the app's records: the sample applications were scored by the mock. Screens show "Simulated output", which is fine for practice, but say so if you present it. ${LIVE_HOWTO}`;
  if (p.aiand && p.mock) return 'AI: MIXED (some answers scored by ai&, some by the mock). The app was probably restarted with different settings. Run: pnpm demo:up';
  if (prov.failed) return 'AI: scoring FAILED for the sample applications. If you use live AI, check AIAND_API_KEY and AI_DAILY_BUDGET_USD in .env, then run: pnpm demo:up';
  return `AI: unclear (${JSON.stringify(p)}). Run: pnpm demo:check`;
}

export const LIVE_HOWTO = 'To use live AI: put your ai& key in .env as  AIAND_API_KEY=...  and set  AI_PROVIDER=aiand , then run: pnpm demo:up';

export function printResults(base, password, { ok, results, fatal }) {
  console.log(`\nLogin check against ${base}`);
  if (fatal) { console.log(`  FAIL  ${fatal}`); return; }
  for (const x of results) console.log(`  ${x.ok ? 'PASS' : 'FAIL'}  ${x.role.padEnd(8)} ${x.email.padEnd(32)} ${x.why}`);
  if (ok) {
    console.log(`\nAll ${results.length} demo accounts can sign in.`);
    const alt = base.includes('localhost') ? base.replace('localhost', '127.0.0.1') : base;
    console.log(`  Employer tab:  ${base}/en/auth/sign-in        (sato.haruka@asanoha.example.jp)`);
    if (alt !== base) console.log(`  Student tab:   ${alt}/en/auth/sign-in        (kalinda@students.example.jp)`);
    console.log(`  Password:      ${password}   (the same for every demo account on THIS computer)`);
    if (alt !== base) console.log('  Use the two different addresses above so the employer and student stay signed in at the same time.');
  } else {
    console.log('\nLogin is NOT working yet. Run: pnpm demo:up');
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const env = readEnv();
  const base = (process.argv[2] || env.APP_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
  if (!env.DEMO_PASSWORD) { console.log('No DEMO_PASSWORD in .env. Run: pnpm demo:up'); process.exit(1); }
  const res = await checkLogins(base, env.DEMO_PASSWORD);
  printResults(base, env.DEMO_PASSWORD, res);
  if (res.ok) {
    console.log(`\nAI setting in .env: AI_PROVIDER=${env.AI_PROVIDER ?? 'mock'}`);
    const v = aiVerdict(await demoScoringProvenance(base, env.DEMO_PASSWORD));
    console.log(v ?? 'AI: the sample applications are still being scored (or there is no demo data). Try again in a minute, or run: pnpm demo:up');
    if (v && env.AI_PROVIDER === 'aiand' && /OFFLINE MOCK/.test(v)) console.log('NOTE: .env now says ai&, but this demo data was scored by the mock. Run  pnpm demo:up  to restart with live AI and fresh data.');
  }
  process.exit(res.ok ? 0 : 1);
}
