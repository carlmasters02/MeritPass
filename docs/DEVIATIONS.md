# Deviations from PROJECT_SPEC.md

| ID | Date | Spec ref | Deviation | Reason |
|---|---|---|---|---|
| DV-001 | 2026-12-12 | §14.4, §15, §18.1 | Session refresh/locale/CSP live in `apps/web/src/proxy.ts`, not `middleware.ts` | Next.js 16 renamed the middleware convention to `proxy`; behaviour unchanged (not an authz layer) |
| DV-002 | 2026-12-12 | §17.3 | Added `POST /api/v1/auth/{sign-up,sign-in,sign-out}` | SEC-04 requires HTTP-only session cookies, so auth calls run server-side instead of from the browser SDK |
| DV-003 | 2026-12-12 | §14.2 | Pinned Next.js 16.4.6 (not 16.5.x) and TypeScript 5.9.3 (not 7.x) | 16.5.1 was 5 days old; TS 7 not yet supported by lint tooling. Revisit after H5 |
| DV-004 | 2026-12-12 | §16.4 `ai_operations` | `provider` check allows `'recorded'`; `is_mock = (provider <> 'aiand')` | §19.8 requires `provider='recorded'` for labeled demo fallbacks; the §16.4 DDL omitted it |
| DV-005 | 2026-12-12 | §16.4 `evaluations` | Added `check (human_review_completed_at is null or human_review_attested)` | Enforces FR-REV-08(c) attestation at the database level |
| DV-006 | 2026-12-12 | §14.6 | One gitignored `.env` at the repo root (loaded by `next.config.ts`) instead of `apps/web/.env.local` | Founder keys already live there (D-20261212-4); one file, one place to protect |
