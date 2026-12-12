import { SignUpInput } from '@meritpass/contracts';
import { publicRoute } from '@/server/authz';
import { createUserClient } from '@/server/db/user-client';
import { ApiError, json, parseJson, route } from '@/server/http';
import { enforceRateLimit, ipHash } from '@/server/rate-limit';
import { log } from '@/server/log';

export const POST = route(async (req, { correlationId }) => {
  publicRoute();
  await enforceRateLimit('auth', ipHash(req));
  const input = await parseJson(req, SignUpInput);
  const db = await createUserClient();
  const { error } = await db.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: { account_type: input.accountType, locale: input.locale },
      emailRedirectTo: `${process.env.APP_BASE_URL}/auth/callback?next=/${input.locale}/dashboard`,
    },
  });
  if (error) {
    log.warn({ correlationId, code: error.code, status: error.status }, 'sign-up failed');
    if (error.code === 'weak_password') throw new ApiError('VALIDATION_FAILED', undefined, [{ path: 'password', issue: 'weak' }]);
    if (error.status === 429) throw new ApiError('RATE_LIMITED');
    // Generic response for everything else (no account enumeration).
  }
  return json({ status: 'confirmation_sent' }, 201);
});
