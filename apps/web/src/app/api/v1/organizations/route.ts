import { OrganizationCreateInput } from '@meritpass/contracts';
import { requireEmployer } from '@/server/authz';
import { json, mapDbError, parseJson, route } from '@/server/http';

// API 1 — create org; caller becomes owner (FR-AUTH-03). One org per employer in MVP.
export const POST = route(async (req) => {
  const s = await requireEmployer();
  const input = await parseJson(req, OrganizationCreateInput);
  const { data: orgId, error } = await s.db.rpc('create_organization', {
    p_name: input.name,
    p_name_ja: input.nameJa ?? undefined,
    p_website: input.website ?? undefined,
  });
  if (error) throw mapDbError(error);
  const { data: org, error: readErr } = await s.db
    .from('organizations')
    .select('id, name, name_ja, website, industry, size_band, description, updated_at')
    .eq('id', orgId as string)
    .single();
  if (readErr) throw mapDbError(readErr);
  return json(org, 201);
});
