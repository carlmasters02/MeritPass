#!/usr/bin/env node
// Stops the app that `pnpm demo:up` started in the background. The local database keeps running (stop it with: pnpm exec supabase stop).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from './login-check.mjs';

const PID_FILE = path.join(ROOT, '.demo-server.pid');
if (!fs.existsSync(PID_FILE)) { console.log('No app started by "pnpm demo:up" is running.'); process.exit(0); }
const pid = Number(fs.readFileSync(PID_FILE, 'utf8'));
try {
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(pid), '/T', '/F']);
  else process.kill(-pid, 'SIGTERM');
  console.log('Stopped the app.');
} catch { console.log('The app was already stopped.'); }
fs.rmSync(PID_FILE, { force: true });
fs.rmSync(path.join(ROOT, '.demo-server.env-hash'), { force: true });
