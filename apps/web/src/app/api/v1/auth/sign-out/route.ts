import { requireSession } from '@/server/authz';
import { route } from '@/server/http';

export const POST = route(async () => {
  const s = await requireSession();
  await s.db.auth.signOut({ scope: 'global' }); // revokes refresh tokens (SEC-04)
  return new Response(null, { status: 204 });
});
