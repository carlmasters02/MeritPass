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

export function printResults(base, password, { ok, results, fatal }) {
  console.log(`\nLogin check against ${base}`);
  if (fatal) { console.log(`  FAIL  ${fatal}`); return; }
  for (const x of results) console.log(`  ${x.ok ? 'PASS' : 'FAIL'}  ${x.role.padEnd(8)} ${x.email.padEnd(32)} ${x.why}`);
  if (ok) {
    console.log(`\nAll ${results.length} demo accounts can sign in.`);
    console.log(`  Sign in at:  ${base}/en/auth/sign-in`);
    console.log(`  Password:    ${password}   (the same for every demo account on THIS computer)`);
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
  process.exit(res.ok ? 0 : 1);
}
