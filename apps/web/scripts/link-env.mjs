// DV-006: Next.js loads `.env` from the app directory in every runtime (incl. the proxy). Point it at the single
// gitignored root `.env` so there is still exactly one key file. Runs before dev/build/start.
// Mac/Linux: a symlink. Windows (symlinks need admin or Developer Mode): falls back to a copy that is refreshed on
// every run, so edits to the root .env always reach the app the next time it starts.
import { copyFileSync, existsSync, lstatSync, readFileSync, symlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const root = join(app, '../../.env');
const target = join(app, '.env');
if (!existsSync(root)) process.exit(0);

let stat = null;
try { stat = lstatSync(target); } catch { /* not there yet */ }
if (stat?.isSymbolicLink()) process.exit(0);
if (stat?.isFile()) {
  if (readFileSync(target, 'utf8') !== readFileSync(root, 'utf8')) { copyFileSync(root, target); console.log('refreshed apps/web/.env from ../../.env'); }
  process.exit(0);
}
try {
  symlinkSync('../../.env', target, 'file');
  console.log('linked apps/web/.env -> ../../.env');
} catch {
  copyFileSync(root, target);
  console.log('copied ../../.env to apps/web/.env (symlinks are not allowed here; it is refreshed on every start)');
}
