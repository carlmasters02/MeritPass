import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createUserClient } from '@/server/db/user-client';
import { publicRoute } from '@/server/authz';

// Email confirmation / recovery landing. Supports PKCE `code` and `token_hash` links.
export async function GET(req: NextRequest) {
  publicRoute();
  const url = req.nextUrl;
  const next = url.searchParams.get('next') ?? '/en/dashboard';
  // Open-redirect guard: only same-site relative paths under a locale.
  const safeNext = /^\/(en|ja)(\/[A-Za-z0-9/_-]*)?$/.test(next) ? next : '/en/dashboard';
  const db = await createUserClient();
  const code = url.searchParams.get('code');
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type') as EmailOtpType | null;
  let ok = false;
  if (code) ok = !(await db.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash && type) ok = !(await db.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  const dest = ok ? safeNext : `/${safeNext.slice(1, 3)}/auth/sign-in?error=link`;
  return NextResponse.redirect(new URL(dest, url.origin));
}
