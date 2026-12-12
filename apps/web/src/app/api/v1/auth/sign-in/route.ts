import { SignInInput } from '@meritpass/contracts';
import { publicRoute } from '@/server/authz';
import { createUserClient } from '@/server/db/user-client';
import { ApiError, json, parseJson, route } from '@/server/http';
import { enforceRateLimit, ipHash } from '@/server/rate-limit';

export const POST = route(async (req) => {
  publicRoute();
  await enforceRateLimit('auth', ipHash(req));
  const input = await parseJson(req, SignInInput);
  const db = await createUserClient();
  const { data, error } = await db.auth.signInWithPassword({ email: input.email, password: input.password });
  if (error || !data.user) throw new ApiError('UNAUTHENTICATED'); // generic (SEC-10)
  return json({ status: 'signed_in' });
});
