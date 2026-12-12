import { publicRoute } from '@/server/authz';
import { json, route } from '@/server/http';

export const GET = route(async () => {
  publicRoute();
  return json({ ok: true });
});
