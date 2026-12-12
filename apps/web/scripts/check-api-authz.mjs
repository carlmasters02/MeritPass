// §18.4 / SEC-01: every route under app/api/v1 must call an authz helper (or declare publicRoute()).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('../src/app/api/v1', import.meta.url).pathname;
const HELPERS = /\b(requireSession|requireStudent|requireEmployer|requireAdmin|requireOrgMember|requireOrgOwner|requireApplicationAccess|publicRoute|requireCron)\(/;
const failures = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (name === 'route.ts') {
      const src = readFileSync(p, 'utf8');
      if (!/from '@\/server\/authz'/.test(src) || !HELPERS.test(src)) failures.push(p.replace(ROOT, 'api/v1'));
    }
  }
}
walk(ROOT);
if (failures.length) {
  console.error(`SEC-01: routes without an authz helper:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log('SEC-01 authz check: all API routes call an authz helper.');
