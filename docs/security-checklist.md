# Security checklist (HCT scope) — status

| Control | Implementation | Status |
|---|---|---|
| SEC-01 authz on every route | `apps/web/scripts/check-api-authz.mjs` (runs in `pnpm lint`) | ✅ enforced |
| SEC-02/13 IDOR, cross-tenant | RLS policies + 404 mapping (`mapDbError`) | ✅ pgTAP written (runs when Docker is up) |
| SEC-03 mass assignment | Zod `.strict()` inputs; server sets owner/org/status; column grants on `profiles`/`organizations` | ✅ |
| SEC-04 sessions | `@supabase/ssr` HTTP-only cookies via server routes; global sign-out | ✅ |
| SEC-05 headers | CSP with per-request nonce (`proxy.ts`), HSTS, nosniff, Referrer-Policy, Permissions-Policy, frame DENY | ✅ (E2E header test pending) |
| SEC-06 CSRF | Origin/Host check on non-GET + JSON content type (`route()` wrapper) | ✅ unit-tested |
| SEC-07 XSS | ESLint bans `dangerouslySetInnerHTML` | ✅ |
| SEC-08 input validation | Zod + DB checks; control/bidi characters rejected (`SafeText`, identity-kit) | ✅ |
| SEC-09 rate limits | `rate_limit_hit()` fixed window; auth routes wired; AI/autosave/link limits defined | ◐ wired as routes are built |
| SEC-11 RLS forced everywhere | Migration loop + pgTAP assertion | ✅ |
| SEC-12 service-role isolation | ESLint `no-restricted-imports`; privileged functions re-assert actor | ✅ |
| SEC-14 immutable published content | Triggers on sets/versions/children | ✅ pgTAP written |
| SEC-17 AI cost abuse | One active op per subject (unique index) + daily budget pre-check | ✅ unit-tested |
| SEC-19/20 AI output untrusted | parse → Zod strict → rule checks → one repair → fail | ✅ unit-tested |
| SEC-21 prompt injection | Nonce-delimited untrusted blocks with tag escaping | ✅ unit + live-tested |
| SEC-25 secrets | `.env*` gitignored (mode 600); gitleaks in CI | ✅ |
| SEC-26 dependencies | Exact pins, lockfile, `pnpm audit` in CI, Dependabot | ✅ |
| SEC-28 log redaction | pino redact paths; unit test proves keys/emails/names/answers never logged | ✅ |
| SEC-30 audit append-only | Trigger + revoked grants; pgTAP | ✅ pgTAP written |
