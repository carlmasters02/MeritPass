import { requireAdmin } from '@/server/authz';
import { json, route } from '@/server/http';
import { datasetVersions } from '@/server/privileged/demo';

// Dataset version card (§21.10): provenance, review status, exemplar counts by locale.
export const GET = route(async () => {
  const s = await requireAdmin();
  return json({ items: await datasetVersions(s.userId) });
});
