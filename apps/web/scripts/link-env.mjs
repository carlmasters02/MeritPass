// DV-006: Next.js loads `.env` from the app directory in every runtime (incl. the proxy). Link it to the single
// gitignored root `.env` so there is still exactly one key file. No-op when already linked or when no root .env exists.
import { existsSync, lstatSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';

const app = new URL('..', import.meta.url).pathname;
const target = join(app, '.env');
if (!existsSync(join(app, '../../.env'))) process.exit(0);
try {
  lstatSync(target);
} catch {
  symlinkSync('../../.env', target);
  console.log('linked apps/web/.env -> ../../.env');
}
