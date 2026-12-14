#!/usr/bin/env node
// One command to get a working local demo with verified logins (Mac, Windows, Linux):
//   pnpm demo:up            start everything, reset demo data, prove every demo login works
//   PORT=3001 pnpm demo:up  use another port
// Steps: Docker check → dependencies → local Supabase → .env repair → build if code changed → start app →
//        demo reset → login check → proof of which AI (live ai& or mock) the app really uses. Safe to run again at any time.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { LIVE_HOWTO, ROOT, aiVerdict, checkLogins, demoScoringProvenance, printResults, readEnv } from './login-check.mjs';

const WIN = process.platform === 'win32';
const PORT = Number(process.env.PORT || 3000);
const BASE = `http://localhost:${PORT}`;
const PID_FILE = path.join(ROOT, '.demo-server.pid');
const ENV_HASH_FILE = path.join(ROOT, '.demo-server.env-hash');
const LOG_FILE = path.join(ROOT, '.demo-server.log');
const STAMP = path.join(ROOT, 'apps/web/.next/.meritpass-build-stamp');
let step = 0;
const say = (msg) => console.log(`\n[${++step}/9] ${msg}`);
const fail = (msg) => { console.log(`\nSTOPPED: ${msg}`); process.exit(1); };
const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: ROOT, shell: WIN, encoding: 'utf8', ...opts });

// 1. Prerequisites (README → Quick start → Step 1)
say('Checking what is installed (Node.js 24, Docker)…');
const nodeMajor = Number(process.versions.node.split('.')[0]);
if (nodeMajor !== 24) fail(`This project needs Node.js version 24, but this computer has ${process.versions.node}. Install Node.js 24 (README → Quick start → Step 1), close and reopen Terminal, then run: pnpm install  and  pnpm demo:up`);
if (run('docker', ['--version']).status !== 0) fail('Docker is not installed. Install Docker Desktop (README → Quick start → Step 1), open it, then run: pnpm demo:up');
if (run('docker', ['info']).status !== 0) fail('Docker is installed but not running. Open Docker Desktop, wait until it says it is running, then run: pnpm demo:up');
console.log(`  Node.js ${process.versions.node} and Docker are ready.`);

// 2. Dependencies
say('Checking installed packages (quick when nothing changed)…');
// Always run: after a `git pull` that adds a package, a missing `pnpm install` would otherwise cause confusing errors.
if (run('pnpm', ['install', '--frozen-lockfile', '--prefer-offline'], { stdio: 'inherit' }).status !== 0) fail('pnpm install failed (see the messages above). If it mentions "Unsupported engine", install Node.js 24 (README, Quick start, Step 1).');

// 3. Local database
say('Starting the local database (the first time downloads a few GB and can take several minutes)…');
if (run('pnpm', ['exec', 'supabase', 'start'], { stdio: 'inherit' }).status !== 0) fail('The local database did not start (see the messages above). Is Docker running?');
// An existing local database keeps its data across `supabase start`, so apply any migrations pulled since (no-op if none).
const mig = run('pnpm', ['exec', 'supabase', 'migration', 'up']);
if (mig.status !== 0) fail(`The database update failed:\n${(mig.stderr || mig.stdout || '').toString().slice(-800)}`);
const status = run('pnpm', ['exec', 'supabase', 'status', '-o', 'env']);
const sb = {};
for (const line of (status.stdout || '').split(/\r?\n/)) { const m = line.match(/^([A-Z_]+)="?([^"]*)"?$/); if (m) sb[m[1]] = m[2]; }
if (!sb.API_URL || !sb.ANON_KEY || !sb.SERVICE_ROLE_KEY) fail('Could not read the local database keys (pnpm exec supabase status -o env).');

// 4. .env: create from the template if missing; fix anything that would stop sign-in
say('Checking settings (.env)…');
const envFile = path.join(ROOT, '.env');
if (!fs.existsSync(envFile)) { fs.copyFileSync(path.join(ROOT, '.env.example'), envFile); console.log('  Created .env from .env.example'); }
let text = fs.readFileSync(envFile, 'utf8');
const originalText = text;
const cur = readEnv();
const set = (key, value, why) => {
  const line = `${key}=${value}`;
  text = new RegExp(`^${key}=.*$`, 'm').test(text) ? text.replace(new RegExp(`^${key}=.*$`, 'm'), line) : `${text.replace(/\n?$/, '\n')}${line}\n`;
  console.log(`  ${key}: ${why}`);
};
const isLocal = !cur.NEXT_PUBLIC_SUPABASE_URL || /127\.0\.0\.1|localhost/.test(cur.NEXT_PUBLIC_SUPABASE_URL);
if (isLocal) {
  if (cur.NEXT_PUBLIC_SUPABASE_URL !== sb.API_URL) set('NEXT_PUBLIC_SUPABASE_URL', sb.API_URL, 'set to the local database');
  if (cur.NEXT_PUBLIC_SUPABASE_ANON_KEY !== sb.ANON_KEY) set('NEXT_PUBLIC_SUPABASE_ANON_KEY', sb.ANON_KEY, 'set to the local database key');
  if (cur.SUPABASE_SERVICE_ROLE_KEY !== sb.SERVICE_ROLE_KEY) set('SUPABASE_SERVICE_ROLE_KEY', sb.SERVICE_ROLE_KEY, 'set to the local database key');
}
if (!cur.CRON_SECRET || cur.CRON_SECRET.length < 16 || /replace/i.test(cur.CRON_SECRET)) set('CRON_SECRET', randomBytes(24).toString('hex'), 'generated');
if (!cur.DEMO_PASSWORD || cur.DEMO_PASSWORD.length < 12) set('DEMO_PASSWORD', 'meritpass-demo-2026', 'set (was missing or too short)');
if (cur.NEXT_PUBLIC_DEMO_MODE !== 'true') set('NEXT_PUBLIC_DEMO_MODE', 'true', 'demo mode on');
if (cur.APP_BASE_URL !== BASE) set('APP_BASE_URL', BASE, `set to ${BASE}`);
if (cur.AI_PROVIDER === 'aiand' && (!cur.AIAND_API_KEY || /replace/i.test(cur.AIAND_API_KEY))) set('AI_PROVIDER', 'mock', 'no ai& key found, so AI runs offline (labeled "Simulated output")');
const envChanged = text !== originalText;
fs.writeFileSync(envFile, text);
const env = readEnv();
const envHash = createHash('sha256').update(text).digest('hex');
if (env.AI_PROVIDER === 'aiand') {
  const r = await fetch(`${env.AIAND_BASE_URL || 'https://api.aiand.com/v1'}/models`, { headers: { authorization: `Bearer ${env.AIAND_API_KEY}` }, signal: AbortSignal.timeout(15000) }).catch(() => null);
  if (r?.status === 401 || r?.status === 403) fail('Your ai& key (AIAND_API_KEY in .env) was rejected. Ask Carl for the current key, or set AI_PROVIDER=mock to run offline.');
  console.log(r?.ok ? '  ai& key accepted (live AI is configured).' : '  Could not reach ai& to check the key (no internet?). Live AI may fail.');
} else console.log(`  AI is OFFLINE (mock). ${LIVE_HOWTO}`);

// 5. Build only when the code or the public settings changed
say('Checking the app build…');
const head = run('git', ['rev-parse', 'HEAD']).stdout?.trim() || 'no-git';
// Uncommitted work counts by CONTENT (not just file names), so a second edit to the same file still triggers a rebuild.
const dirty = [
  run('git', ['diff', 'HEAD', '--', 'apps', 'packages'], { maxBuffer: 64 * 1024 * 1024 }).stdout || '',
  ...(run('git', ['ls-files', '--others', '--exclude-standard', '--', 'apps', 'packages']).stdout || '').split(/\r?\n/).filter(Boolean)
    .map((f) => { try { return `${f}:${createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex')}`; } catch { return f; } }),
].join('\n');
const pub = Object.entries(env).filter(([k]) => k.startsWith('NEXT_PUBLIC_')).sort().map(([k, v]) => `${k}=${v}`).join('\n');
const want = createHash('sha256').update(`${head}\n${dirty}\n${pub}`).digest('hex');
const have = fs.existsSync(STAMP) ? fs.readFileSync(STAMP, 'utf8') : '';
const needBuild = !fs.existsSync(path.join(ROOT, 'apps/web/.next/BUILD_ID')) || have !== want;

// 6. Start (or restart) the app
const portBusy = () => new Promise((res) => { const s = net.connect(PORT, '127.0.0.1'); s.once('connect', () => { s.destroy(); res(true); }); s.once('error', () => res(false)); });
const healthy = async () => { try { return (await fetch(`${BASE}/api/v1/health`)).ok; } catch { return false; } };
const stopOurs = () => {
  fs.rmSync(ENV_HASH_FILE, { force: true });
  if (!fs.existsSync(PID_FILE)) return false;
  const pid = Number(fs.readFileSync(PID_FILE, 'utf8'));
  try { if (WIN) run('taskkill', ['/pid', String(pid), '/T', '/F']); else process.kill(-pid, 'SIGTERM'); } catch { /* already stopped */ }
  fs.rmSync(PID_FILE, { force: true });
  return true;
};
const startedWith = fs.existsSync(ENV_HASH_FILE) ? fs.readFileSync(ENV_HASH_FILE, 'utf8') : '';
const restartNeeded = needBuild || envChanged || (fs.existsSync(PID_FILE) && startedWith !== envHash);
if (restartNeeded && stopOurs()) {
  for (let i = 0; i < 20 && (await portBusy()); i++) await new Promise((r) => setTimeout(r, 500));
}
if (restartNeeded && (await portBusy())) {
  if (!(await healthy())) fail(`Something else is using port ${PORT}. Close it, or run with another port, e.g.  PORT=3001 pnpm demo:up`);
  fail(`An older copy of the app is still running on port ${PORT}. Close that Terminal window (or press Ctrl+C in it), then run: pnpm demo:up`);
}
if (needBuild) {
  console.log('  Building the app (about 1–2 minutes)…');
  if (run('pnpm', ['build'], { stdio: 'inherit' }).status !== 0) fail('The build failed (see the messages above).');
  fs.writeFileSync(STAMP, want);
} else console.log('  Build is up to date.');
say(`Starting the app on ${BASE}…`);
if (await portBusy()) {
  if (!(await healthy())) fail(`Something else is using port ${PORT}. Close it, or run with another port, e.g.  PORT=3001 pnpm demo:up`);
  if (restartNeeded) fail(`An older copy of the app is still running on port ${PORT}. Close that Terminal window (or press Ctrl+C in it), then run: pnpm demo:up`);
  console.log('  The app is already running.');
}
if (!(await portBusy())) {
  const log = fs.openSync(LOG_FILE, 'a');
  const child = spawn('pnpm', ['--filter', '@meritpass/web', 'start', '--port', String(PORT)], { cwd: ROOT, detached: !WIN, shell: WIN, stdio: ['ignore', log, log] });
  fs.writeFileSync(PID_FILE, String(child.pid));
  fs.writeFileSync(ENV_HASH_FILE, envHash);
  child.unref();
  let up = false;
  for (let i = 0; i < 90 && !up; i++) { await new Promise((r) => setTimeout(r, 1000)); up = await healthy(); }
  if (!up) fail('The app did not start within 90 seconds. Details are in .demo-server.log');
  console.log('  The app is running in the background (log: .demo-server.log).');
}

// 7. Reset the demo data (re-creates every demo account with this computer's DEMO_PASSWORD)
say('Resetting the demo data…');
let reset;
for (let i = 0; i < 3; i++) {
  reset = await fetch(`${BASE}/api/v1/admin/demo/reset`, {
    method: 'POST',
    headers: { authorization: `Bearer ${env.CRON_SECRET}`, origin: BASE, 'content-type': 'application/json' },
    body: JSON.stringify({ confirm: 'RESET DEMO' }),
  }).catch(() => null);
  if (reset?.ok) break;
  await new Promise((r) => setTimeout(r, 3000));
}
if (!reset?.ok) fail(`The demo reset failed (HTTP ${reset?.status ?? 'no response'}). Details are in .demo-server.log`);
console.log('  Demo data is fresh. Everyone who was signed in must sign in again.');

// 8. Prove that every demo login works
say('Testing every demo login…');
const res = await checkLogins(BASE, env.DEMO_PASSWORD);
printResults(BASE, env.DEMO_PASSWORD, res);
if (!res.ok) process.exit(1);

// 9. Prove which AI the running app really uses: the reset makes the app score the sample answers;
//    read which provider scored each fresh evaluation (the app's own records, no extra AI spend).
say('Checking which AI the app is really using (waiting for the sample answers to be scored, up to 2 minutes)…');
let verdict = null;
for (let i = 0; i < 40 && !verdict; i++) {
  await new Promise((r) => setTimeout(r, 3000));
  verdict = aiVerdict(await demoScoringProvenance(BASE, env.DEMO_PASSWORD));
}
console.log(`\n${verdict ?? 'AI: could not confirm yet (scoring is still running). Run  pnpm demo:check  in a minute.'}`);
console.log('\nThe app keeps running in the background. To stop it: pnpm demo:down');
process.exit(0);
