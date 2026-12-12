# Security checklist (HCT scope) — status

| Control | Implementation | Status |
|---|---|---|
| SEC-01 authz on every route | `apps/web/scripts/check-api-authz.mjs` (runs in `pnpm lint`) | ✅ enforced |
| SEC-02/13 IDOR, cross-tenant | RLS policies + 404 mapping (`mapDbError`) | ✅ pgTAP 90/90 (RLS matrix + workflow deny cases) |
| SEC-03 mass assignment | Zod `.strict()` inputs; server sets owner/org/status; column grants on `profiles`/`organizations` | ✅ |
| SEC-04 sessions | `@supabase/ssr` HTTP-only cookies via server routes; global sign-out | ✅ |
| SEC-05 headers | CSP with per-request nonce (`proxy.ts`), HSTS, nosniff, Referrer-Policy, Permissions-Policy, frame DENY | ✅ |
| SEC-06 CSRF | Origin/Host check on non-GET + JSON content type (`route()` wrapper) | ✅ unit-tested |
| SEC-07 XSS | ESLint bans `dangerouslySetInnerHTML` | ✅ |
| SEC-08 input validation | Zod + DB checks; control/bidi characters rejected (`SafeText`, identity-kit) | ✅ |
| SEC-09 rate limits | `rate_limit_hit()` fixed window; auth routes wired; AI/autosave/link limits defined | ✅ auth, AI (org + katakana), autosave, share-link creation, public job page |
| SEC-11 RLS forced everywhere | Migration loop + pgTAP assertion | ✅ |
| SEC-12 service-role isolation | ESLint `no-restricted-imports`; privileged functions re-assert actor | ✅ |
| SEC-14 immutable published content | Triggers on sets/versions/children | ✅ pgTAP |
| SEC-17 AI cost abuse | One active op per subject (unique index) + daily budget pre-check | ✅ unit-tested |
| SEC-19/20 AI output untrusted | parse → Zod strict → rule checks → one repair → fail | ✅ unit-tested |
| SEC-21 prompt injection | Nonce-delimited untrusted blocks with tag escaping | ✅ unit + live-tested |
| SEC-25 secrets | `.env*` gitignored (mode 600); gitleaks in CI | ✅ |
| SEC-26 dependencies | Exact pins, lockfile, `pnpm audit` in CI, Dependabot | ✅ |
| SEC-28 log redaction | pino redact paths; unit test proves keys/emails/names/answers never logged | ✅ |
| SEC-30 audit append-only | Trigger + revoked grants; pgTAP | ✅ pgTAP |
| SEC-24 public data allow-list | Public job page DTO built server-side (no keys, rubrics, notes, AI rationales); invalid/revoked/closed links indistinguishable | ✅ E2E |
| Portal separation | Role guards on every page (`guardPage`), employer/admin locale guard, student/employer redirects | ✅ browser E2E |
| Human-review gate | Results invisible to students until `complete_human_review`; decisions blocked before it; no bulk confirmation endpoint | ✅ pgTAP + E2E |
| Accessibility (S-2) | axe: zero serious/critical on both portals | ✅ browser E2E |
