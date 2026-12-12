import { IdentityPreviewInput } from '@meritpass/contracts';
import { requireStudent } from '@/server/authz';
import { json, parseJson, route } from '@/server/http';
import { preview } from '@/server/services/identity';

// API 5 — deterministic transforms + compatibility check; nothing is stored.
export const POST = route(async (req) => {
  await requireStudent();
  const input = await parseJson(req, IdentityPreviewInput);
  return json(preview(input.legalName, input.katakana, input.preset));
});
