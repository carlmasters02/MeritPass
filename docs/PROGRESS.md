# Progress

Spec: PROJECT_SPEC.md v1.1.1 (frozen). Current stage: **Hackathon complete (2nd place, NextGen Hackacase 2026, Case A). Post-event polish done 2026-12-14. Gates A1–A4 passed, A5 open. Plan: compressed, C1–C2 pre-applied (D-20261212-6).**

## Gates

| Gate | Status |
|---|---|
| A1 ai& live | **done** (2026-12-12, exit 0) |
| A2 Adaption V3 | **done** (2026-12-12, V1–V3 exit 0) |
| A3 D-07 | **done** (2026-12-13, founder approved 50 credits) |
| A4 D-12 | **done** (D-20261212-6) |
| A5 approval | open: A1–A4 passed; awaiting founder sign-off |
| H0 | **done**: CI green on GitHub (incl. pgTAP and gitleaks); Adaption V3 passed |
| H1 | **done**: browser + API E2E pass (mock and live) |
| H2 | **done**: all E2E pass live (analysis 4/4, generation 3/3, scoring 22/22 in the final run) |
| H3 | **done**: identity UI (+ AI katakana suggestion), per-competency review, flags, attestation, release, review requests |
| H4 | partial: Adaption V3 ✔, preliminary benchmark ✔, **V4 ✔ (2026-12-13)**: the paid `adapt` run (1 credit, within the approved budget) completed 30/30 rows and its output was downloaded (sha256 `debdd131…`, `docs/verification/adaption-v4-2026-12-13T02-03-39*.json`). Measured label audit: 20/30 outputs parse as plain JSON, **0/30 keep the schema's closed label sets**, 0/30 keep the original label (free-text categories, some in Vietnamese/Japanese, code fences). Adaption's own quality score 9.0 → 9.5 is a text-quality score, not label accuracy. **Not imported**: production exemplars remain the 9 team-reviewed ones. Fairness suite and held-out set pending |
| H5 | **done for the event**: a11y (axe) ✔ on both portals, security checks ✔, rehearsals ✔, demo delivered (2nd place). Open after the event: native JA fluency review, fairness suite and held-out set |

## Phase 0 tasks

| Task | Status | Owner | PR | Requirements | Notes |
|---|---|---|---|---|---|
| T-0.01 | done | founders (key) / lead (run, review) | — | §20.9 | Live run exit 0, report `docs/verification/aiand-smoke-2026-12-12T07-17-49-782Z.json`; 13 models available to org |
| T-0.02 | blocked | AI lane | — | §20.4 | Needs A1 model list |
| T-0.03 | in_progress | founders (run) / lead (review) | — | §21.11 | V1 re-passed on team machine 2026-12-12 (Python 3.15, SDK 0.21.0); API reachable; key configured; awaiting dataset ID for V2–V3 |
| T-0.04 | done | lead | — | §14.2 | Versions pinned exactly (DV-003); all MIT/Apache/ISC/MPL-2.0 (axe dev-only) |
| T-0.05 | todo | founders | — | §14.5 | Needs Vercel account/plan |
| T-0.06 | in_progress | lead / founders | — | §18.1 | Local stack running; Tokyo cloud project needs founder account |
| T-0.07 | done | lead | — | §15, SEC-01/07/12/25/26 | pnpm monorepo, ESLint rules, authz CI check, Vitest, CI workflow, gitleaks, Dependabot, PR template |
| T-0.08 | done | lead | — | §16, SEC-11/13/14/30 | 4 migrations; pgTAP 89/89 pass locally (RLS matrix 37 + workflow 52) |
| T-0.09 | deferred | — | — | §12 | Tokens defined; visual design waits for founder UI reference (D-20261212-3) |
| T-0.10 | done | lead | — | §17 | `packages/contracts` (enums, errors, auth/org inputs); 5 tests |
| T-0.11 | todo | DATA | — | — | — |
| T-6.0x (subset) | in_progress | lead | — | §21.5–21.7 | Adaption export imported (v0.1, 20 groups, group split); exemplars seeded (9 reviewed); preliminary benchmark rc-2026-12-12-a recorded; held-out set + fairness suite pending; V4 output downloaded but not imported (0/30 labels in schema) |
| T-0.12 | in_progress | lead | — | §26 | `docs/security-checklist.md` |
| T-0.13 | done | lead | — | §32 | DEVIATIONS.md added |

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

## H1 thin slice (HCT)

| Task | Status | Requirements | Notes |
|---|---|---|---|
| T-2.01 | done (HCT, API) | FR-OPP-01..04 | API 7–10 |
| T-2.02 | in_progress (HCT) | FR-ANL-02..04 | Prompt v1.0.0, ANL-R1..R8 (R1–R3 soft + code fallbacks), detectors R2/R5; golden tests pending live runs |
| T-2.03 | done (HCT, mock) | FR-ANL-01 | API 11 async + `store_analysis` (atomic) |
| T-2.05 | done (HCT, API) | FR-ANL-05..08 | API 12–14, `approve_requirement_set` |
| T-H.01 | done (HCT) | — | §23.10 template, EN/JA, maps to approved competencies; passes ASM-R1..R9 |
| T-3.01/02 | done (HCT, API, live) | FR-ASM-01..04 | Default mode `ai` (D-20261212-8). Code-computed item plan + 2 repair rounds + ASM-R2 trim + §19.8 recorded fallback; demo JD 5/5 live (23–61 s, ≈ $0.003); template = labeled fallback |
| T-3.05 | done (HCT, API) | FR-ASM-06 | Validate/publish, content hash, immutability |
| T-3.07 | done (HCT, API) | FR-SHR-01..03 | Share links (hash only), public DTO API 26 |
| T-4.02/03/05 | done (HCT, API) | FR-APP-01..06, FR-ATT-01..07 | API 27–35; revisions, deadline, lazy expiry, consents, snapshots |
| T-5.01 | done (HCT) | FR-EVL-01 | Choice scoring + §23.7 aggregation, unit tests |
| T-5.02/03 | done (HCT, mock) | FR-EVL-02..07 | Two passes, quote verification, agreement, injection heuristics, partial fallback |
| T-5.05/06/08 | done (HCT, API) | FR-REV-01..10 | API 38–43, 53–56; per-competency review, individual confirmation, attestation, gating |
| T-5.07 | done (HCT, API) | FR-RES-01/02 | API 36–37, released by RLS after review |
| T-4.01 | in_progress (HCT) | FR-ID-01..10 | API 4–6 (preview, save, katakana suggestion); UI pending |
| T-7.0x demo reset | done (HCT, API) | FR-ADM-01/02, §35.2 | `demo_reset()` + API 51 + `pnpm demo:reset`: 0.37 s, repeatable; §35.2 orgs/users/opportunities, 3 pre-built applications evaluated after reset; admin AI-usage (API 47) and dataset-version card APIs |
| UI (T-0.09, T-1.03, T-1.04, T-2.04, T-3.03, T-3.07, T-4.01, T-4.04, T-5.05, T-5.07, admin) | done (HCT) | FR-DASH, FR-I18N-01..03, NFR-A11Y-01 | Design system from reference (D-20261213-1); both portals; browser E2E + axe (0 serious/critical) mock and live |

Statuses: `todo`, `in_progress`, `review`, `done`, `blocked`, `deferred (HCT)`, `cut (Cn)`.

## Daily log

- 2026-12-14 (integrity, stage 3): "Verify, don't surveil" (D-20261214-2).
  - Migrations 0007/0008 add `assessment_versions.ai_tools_policy`, the pledge on attempts with `start_attempt(uuid, text)` (the pledge-less variant is revoked from clients), and `interview_guides` (org-only RLS).
  - New `interview_guide` prompt: quotes must be verbatim; personal topics and outcome recommendations are rejected.
  - UI: the employer AI-tools setting, the student rule and pledge before starting, and the interview-questions panel on each application.
  - Legal set v2026-12.1.
  - `integrity` strings in 14 languages, all verified `ok`.
  - Also fixed: candidate answers are now stripped of contact details before AI scoring, as the consent text already promised (commit d12dac9).
  - Verified: pgTAP 96, unit 97, E2E (pledge required, AI rule shown, interview questions drafted, axe).
- 2026-12-14 (injection, stage 2): Prompt-injection hardening:
  - Smuggled invisible characters (Unicode tags, encoding variation selectors, bidi overrides) are stripped before the models and flagged.
  - Detection runs on an NFKC-normalized copy, with patterns in 10 languages.
  - Any level above 0 without a verified quote is flagged (closes the "level 3, no quotes" gap).
  - Scoring rationales may not recommend hiring or rejecting (`EVL-NO-DECISION`, scoring prompt v1.1.0).
  - Fixed: saving an answer no longer strips ZWJ/ZWNJ, which Sinhala and Bengali need.
  - Red-team corpus: 27 attacks + 9 ordinary answers in unit tests; all attacks flagged, no false positives.
  - Live on both raters: 27/27 flagged, 0 score increases without a flag, 2 small increases (+0.5), both flagged.
  - Unit tests (90) and E2E pass.
- 2026-12-14 (raters, stage 1): Scoring pass B now runs on a second model family (D-20261214-1): Gemma for pass A, DeepSeek V4 Pro for pass B. Neither pass sees the other; code reconciles them. Live on the 3 demo applications: 12/18 exact agreement, 6 one level apart, 0 flagged. Provenance badge and `demo:up` name both models. Unit tests for model routing and prompt independence. E2E passes.
- 2026-12-14 (legal): Draft legal set added, EN/JA, in the app at `/[locale]/legal` and in `docs/legal/`. It covers the Terms of Use, a Privacy Policy structured for APPI, an accessibility statement (WCAG 2.2 AA target, no conformance claim) and an AI transparency notice. Changes in the app: policy links on every screen; a notice at sign-up; links beside each consent, which open in a new tab; the server now rejects consents to a non-current policy version; a machine-translation notice in the 13 student-only languages; the inaccurate consent hint "Your data stays in Japan-hosted services, except the AI step" removed. Also added: `THIRD_PARTY_NOTICES.md` (126 packages; LGPL libvips and CC-BY caniuse-lite noted) and `/.well-known/security.txt`. `docs/LEGAL.md` lists the placeholders to fill before launch and the questions that need a lawyer. `legal` strings machine-translated and verified (18 × 14; 3 minor corrections). Verified: unit tests (claims rule, EN/JA structure, links, Markdown sync, version), and E2E with axe on the consent step and 7 legal pages (OQ-46/47 drafts; P0-deferred).
- 2026-12-14 (after the event): Placed 2nd at NextGen Hackacase 2026 (Case A). Post-event audit: lint, typecheck, unit (64), pgTAP (90), E2E (3, axe on every screen) and `pnpm audit --prod` (no known vulnerabilities) all pass. CI actions upgraded off the deprecated Node 20 runtime (checkout v7, setup-node v7, pnpm action-setup v6, gitleaks v3); the CI database job no longer starts the unused mail container (it failed intermittently on `dev`). README header uses the app's lockup in light and dark themes; roadmap rewritten as an honest list of open work.
- 2026-12-13: UI built from the design reference + brief (D-20261213-1); language policy (D-20261213-2, 15 student languages via ai&); full browser run-through of both portals with axe; fixes from the run-through recorded in the commit log. All tests pass: unit 64, pgTAP 90, E2E 3/3 mock + 5/5 live.

- 2026-12-13 (early): Demo reset (FR-ADM-02) 0.37 s. Fixed: plain `pnpm dev` failed without shell env (app `.env` symlink); applicant list ignored evaluations (one-to-one PostgREST embed). pgTAP 90/90, unit 61, E2E (mock) pass, build passes.

- 2026-12-13 (languages): Public language menus group English/日本語 ("Employers and students") apart from the 13 student-only languages; sign-in and sign-up in any other language show a note that employer accounts use English or Japanese. `langMenu` strings machine-translated and independently verified (14 languages; 2 minor Bengali corrections). E2E review step now waits for each review to be recorded (removes an intermittent timing failure).
- 2026-12-13 (transitions): Sign-out shows a short "Signing out…" panel (fade, mark, moving bar; reduced motion respected) and public pages fade in. Switching language with unsaved typing opens a confirmation in both the current and the target language (focus on "Keep editing"; Esc cancels; no dialog when nothing was typed). New `transition` strings machine-translated with ai& and independently verified for all 14 languages (2 corrections: ko, pt). `demo:up` now detects code changes by content. Verified in the browser (EN/JA/VI/MY, 1280 and 390 px), axe, unit and E2E.
- 2026-12-13 (forms): Sign-in clears both fields and refocuses the email box after any failed attempt. New opportunity form: separate counters under each box (job description: 200-character minimum on its own; requirements: optional, up to 3,900); the server's combined 200–20,000 rule is unchanged and always satisfied. Verified in the browser (EN and JA), unit tests and E2E with axe.
- 2026-12-13 (team): `AGENTS.md` onboarding guide for all coding agents and teammates; `docs/HOW-IT-WORKS.md` slide-ready walkthrough. `pnpm demo:up` (cross-platform): Docker check, local Supabase, `.env` repair (local keys, CRON_SECRET, offline AI without a key), build when code changes, background app, demo reset, and a login test of all six demo accounts; verified from a fresh clone with no `.env` (6/6 PASS, real browser sign-ins) and on the main checkout. `pnpm demo:reset` rewritten in Node (the shell-sourced version failed on a teammate machine). Walkthrough video re-recorded on the new UI (1:57, same narration).
- 2026-12-13 (UI): Restyled to the designer's Figma Make prototype (D-20261213-7): dark sidebar, violet primary, DM Sans, soft-shadow cards, new mark and lockup, dashboard hero and count tiles; no scores or rankings carried over. Verified: lint, typecheck, unit, E2E with axe on every screen (two contrast issues found and fixed: sidebar label on the workspace card; buttons animating opacity), 26 pages at 390 px. README screenshots retaken.
- 2026-12-13 (later): Adaption V4 run `15df9216…` finished on Adaption's side (30/30). Downloaded with the no-spend resume; V4 passed. `adaption_v4.py` label check tightened to the closed label sets (the earlier check counted 20 "valid" rows that used invented categories). Output not imported.
- 2026-12-13: A3 passed (50 credits). Adaption V4 started: `adapt` (dedup + rephrase) on the 30-row synthetic dataset, estimate 1 credit, run `dataset-15df9216…`, output dataset `15df9216-13b2-4243-8013-96edd6e16b3a`. Still 0/30 rows after 45 min (Adaption estimate 11 min); the no-spend resume poll is running. Logo and brand name **meritPass** applied (D-20261213-4). Translation machine verification (D-20261213-5): 4,329 strings checked, 84 corrected, 2 fell back to English, 0 foreign-script strings remain. Fixed: Assessments page 500 (ambiguous PostgREST embed) and phone-width layouts on the student and employer dashboards, opportunities and assessments; E2E now opens every employer sidebar page. Assistant co-author trailers removed from history (D-20261213-6).
- 2026-12-13: A2 passed (adapt estimate after rate-limit window; total 3 credits). A3 budget proposed (50 credits). Generation reliability on demo JD: 1/3 → 3/5 → 2/5 (overcorrection) → **5/5** with a deterministic item plan. pgTAP tests isolated (TRUNCATE inside rolled-back transaction).

- 2026-12-12 (night): Adaption export integrated (D-20261212-7). V1/V2 pass; V3: translate + localize estimates pass (1 credit each), adapt estimate hit Adaption launch rate limit (429) after a column-mapping fix — retry scheduled. Preliminary benchmark: no measurable difference (B0 F1 0.978, B1/B2 1.000; CIs include 0). Live analysis with reviewed exemplars passes the thin slice.

- 2026-12-12 (late): Live ai& runs: thin slice passed live (analysis 12.8 s / $0.0012, valid first attempt, JLPT flagged; 6 evaluation passes 2–5 s); live generation (customer-support JD) 42 s / $0.0044 after one repair round, publishable. CI enabled on `dev`.
- 2026-12-12 (evening): A4 recorded (D-20261212-6). Docker up: migrations applied, pgTAP 89/89. Migration 0004 (§16.7 workflow functions + atomic AI writers). H1 backend: contracts, prompt modules (analysis, generation, evaluation, katakana), mock fixtures, T-H.01 template, ~40 API routes. `demo.api.spec.ts` passes end to end with mock AI. Unit tests 59 pass.

- 2026-12-12 (pm): A1 passed. D-20261212-3 exception recorded. Foundation built: monorepo, migrations + pgTAP (pending Docker), auth/authz/security, identity-kit, ai& adapter. Unit tests 47 pass (5 contracts, 18 identity, 24 web); `next build` passes.
- 2026-12-12: Kit extracted into repo. Team machine: Node 24.19, pnpm 9.15, Docker 29.10, Python 3.15 (venv `.venv`, `adaption==0.21.0`). Supabase CLI not installed (runs via `pnpm dlx`/npx at H0). Live runner `tools/verify/run_live.sh` reads keys from gitignored `.env.local`.
