import { CreateOpportunityInput, ListOpportunitiesQuery } from '@meritpass/contracts';
import { requireOrgMember } from '@/server/authz';
import { json, parseJson, parseQuery, route } from '@/server/http';
import { createOpportunity, listOpportunities } from '@/server/services/opportunities';

// API 7–8
export const POST = route(async (req) => {
  const s = await requireOrgMember();
  const input = await parseJson(req, CreateOpportunityInput);
  return json(await createOpportunity(s, input), 201);
});

export const GET = route(async (req) => {
  const s = await requireOrgMember();
  const q = parseQuery(req, ListOpportunitiesQuery);
  return json({ items: await listOpportunities(s, q.status), nextCursor: null });
});
