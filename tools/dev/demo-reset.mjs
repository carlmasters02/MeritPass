#!/usr/bin/env node
// Resets the demo data on a running app (FR-ADM-02). Cross-platform replacement for tools/demo/reset.sh:
// reads .env with Node (no shell sourcing, so Windows line endings and blank values cannot break it).
// Usage: pnpm demo:reset [base URL]   (default: APP_BASE_URL from .env)
import { readEnv } from './login-check.mjs';

const env = readEnv();
const base = (process.argv[2] || env.APP_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
if (!env.CRON_SECRET) { console.log('No CRON_SECRET in .env. Run: pnpm demo:up (it sets everything up).'); process.exit(1); }
let r;
try {
  r = await fetch(`${base}/api/v1/admin/demo/reset`, {
    method: 'POST',
    headers: { authorization: `Bearer ${env.CRON_SECRET}`, origin: base, 'content-type': 'application/json' },
    body: JSON.stringify({ confirm: 'RESET DEMO' }),
  });
} catch {
  console.log(`The app is not running at ${base}. Run: pnpm demo:up`);
  process.exit(1);
}
const body = await r.text();
if (!r.ok) { console.log(`Demo reset failed (HTTP ${r.status}): ${body.slice(0, 300)}\nRun: pnpm demo:up`); process.exit(1); }
const j = JSON.parse(body);
console.log(`Demo data reset (seed ${j.seedVersion}, ${j.durationMs} ms). Everyone must sign in again. Check logins with: pnpm demo:check`);
