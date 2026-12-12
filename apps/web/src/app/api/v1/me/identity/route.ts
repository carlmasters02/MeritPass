import { IdentityInput } from '@meritpass/contracts';
import { requireStudent } from '@/server/authz';
import { json, parseJson, route } from '@/server/http';
import { getIdentity, saveIdentity } from '@/server/services/identity';

// API 4 — legal name stored exactly as entered (S-5).
export const GET = route(async () => {
  const s = await requireStudent();
  return json(await getIdentity(s));
});

export const PUT = route(async (req) => {
  const s = await requireStudent();
  const input = await parseJson(req, IdentityInput);
  return json(await saveIdentity(s, input));
});
