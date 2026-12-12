# Progress

Spec: PROJECT_SPEC.md v1.1.1 (frozen). Current stage: **Phase 0 — gates A2–A4 open; sponsor-independent H0 work in progress under D-20261212-3.**

## Gates

| Gate | Status |
|---|---|
| A1 ai& live | **done** (2026-12-12, exit 0) |
| A2 Adaption V3 | todo (V1 done) |
| A3 D-07 | blocked on A2 |
| A4 D-12 | todo |
| A5 approval | blocked on A1–A4 |
| H0 … H5 | not started |

## Phase 0 tasks

| Task | Status | Owner | PR | Requirements | Notes |
|---|---|---|---|---|---|
| T-0.01 | done | founders (key) / Claude (run, review) | — | §20.9 | Live run exit 0, report `docs/verification/aiand-smoke-2026-12-12T07-17-49-782Z.json`; 13 models available to org |
| T-0.02 | blocked | AI lane | — | §20.4 | Needs A1 model list |
| T-0.03 | in_progress | founders (run) / Claude (review) | — | §21.11 | V1 re-passed on team machine 2026-12-12 (Python 3.15, SDK 0.21.0); API reachable; key configured; awaiting dataset ID for V2–V3 |
| T-0.04 | done | Claude | — | §14.2 | Versions pinned exactly (DV-003); all MIT/Apache/ISC/MPL-2.0 (axe dev-only) |
| T-0.05 | todo | founders | — | §14.5 | Needs Vercel account/plan |
| T-0.06 | in_progress | Claude / founders | — | §18.1 | Local config done (Tokyo cloud project needs founder account); local stack blocked: Docker daemon stopped |
| T-0.07 | done | Claude | — | §15, SEC-01/07/12/25/26 | pnpm monorepo, ESLint rules, authz CI check, Vitest, CI workflow, gitleaks, Dependabot, PR template |
| T-0.08 | review | Claude | — | §16, SEC-11/13/14/30 | 3 migrations (schema, RLS, functions); pgTAP 35-assertion matrix written — not yet executed (Docker) |
| T-0.09 | deferred | — | — | §12 | Tokens defined; visual design waits for founder UI reference (D-20261212-3) |
| T-0.10 | done | Claude | — | §17 | `packages/contracts` (enums, errors, auth/org inputs); 5 tests |
| T-0.11 | todo | DATA | — | — | — |
| T-0.12 | in_progress | Claude | — | §26 | `docs/security-checklist.md` |
| T-0.13 | done | Claude | — | §32 | DEVIATIONS.md added |

## HCT tasks started early (D-20261212-3)

| Task | Status | Requirements | Notes |
|---|---|---|---|
| T-1.01 | in_progress (HCT) | FR-AUTH-01..05 | Sign-up/in/out routes, callback, profile trigger, role-locked account type; needs local Supabase to E2E |
| T-1.02 | done (HCT) | SEC-01/02/06 | `authz.ts`, error envelope, correlation IDs, Origin check |
| T-1.03 | in_progress (HCT) | FR-I18N-01 | next-intl EN/JA routing, shell, guards; visual design pending founder reference |
| T-1.05 | in_progress (HCT) | FR-AUTH-03, FR-ORG-01 (create) | Org creation API + onboarding page |
| T-1.07 | done (HCT) | FR-ID-01..05, 08, 10; TST-ID-01..12 | `packages/identity-kit`, 18 tests |
| T-1.08 | in_progress (HCT) | SEC-09/28 | Logger redaction, env validation, rate limiting done; audit via `write_audit()` |
| T-1.10 | in_progress (HCT) | §19.2–19.9 | ai& + mock adapters, run-operation (budget, retries, repair, accounting), poll API 44, cron sweep; live adapter test passed |

Statuses: `todo`, `in_progress`, `review`, `done`, `blocked`, `deferred (HCT)`, `cut (Cn)`.

## Daily log

- 2026-12-12 (pm): A1 passed. D-20261212-3 exception recorded. Foundation built: monorepo, migrations + pgTAP (pending Docker), auth/authz/security, identity-kit, ai& adapter. Unit tests 47 pass (5 contracts, 18 identity, 24 web); `next build` passes.
- 2026-12-12: Kit extracted into repo. Team machine: Node 24.19, pnpm 9.15, Docker 29.10, Python 3.15 (venv `.venv`, `adaption==0.21.0`). Supabase CLI not installed (runs via `pnpm dlx`/npx at H0). Live runner `tools/verify/run_live.sh` reads keys from gitignored `.env.local`.
