# Deviations from PROJECT_SPEC.md

| ID | Date | Spec ref | Deviation | Reason |
|---|---|---|---|---|
| DV-001 | 2026-12-12 | §14.4, §15, §18.1 | Session refresh/locale/CSP live in `apps/web/src/proxy.ts`, not `middleware.ts` | Next.js 16 renamed the middleware convention to `proxy`; behaviour unchanged (not an authz layer) |
| DV-002 | 2026-12-12 | §17.3 | Added `POST /api/v1/auth/{sign-up,sign-in,sign-out}` | SEC-04 requires HTTP-only session cookies, so auth calls run server-side instead of from the browser SDK |
| DV-003 | 2026-12-12 | §14.2 | Pinned Next.js 16.4.6 (not 16.5.x) and TypeScript 5.9.3 (not 7.x) | 16.5.1 was 5 days old; TS 7 not yet supported by lint tooling. Revisit after H5 |
| DV-004 | 2026-12-12 | §16.4 `ai_operations` | `provider` check allows `'recorded'`; `is_mock = (provider <> 'aiand')` | §19.8 requires `provider='recorded'` for labeled demo fallbacks; the §16.4 DDL omitted it |
| DV-005 | 2026-12-12 | §16.4 `evaluations` | Added `check (human_review_completed_at is null or human_review_attested)` | Enforces FR-REV-08(c) attestation at the database level |
| DV-006 | 2026-12-12 | §14.6 | One gitignored `.env` at the repo root instead of `apps/web/.env.local`; `apps/web/.env` is a gitignored symlink to it (created by `predev`/`prebuild`/`prestart`) | Founder keys already live there (D-20261212-4). The symlink is needed because `loadEnvConfig` in `next.config.ts` does not reach the proxy runtime (plain `pnpm dev` returned 500 without it) (2026-12-13: on Windows, where symlinks need admin rights, `link-env.mjs` copies the file instead and refreshes the copy on every start) |
| DV-007 | 2026-12-12 | §21.4, §21.7 | Preliminary benchmark uses a group-level dev/eval split of the Adaption-translated dataset (founder instruction) instead of the §21.7 held-out set | The held-out set does not exist yet; this eval split was processed by Adaption, so it is labeled preliminary and never presented as the §21.7 benchmark |
| DV-008 | 2026-12-12 | §21.7 | Benchmark task is single-requirement classification (`reviewSuggested` F1 primary), not full JD analysis; config in `tools/bench/config.json` (not YAML) | Matches the Adaption dataset's record contract; JSON avoids a YAML dependency |
| DV-009 | 2026-12-12 | §21.4, §21.6 | Exemplars for live job analysis are single-requirement classification records (task `job_analysis`), rendered as labeling references | Only reviewed dataset available; full `JobAnalysisOutput` exemplars remain P0-deferred |
| DV-010 | 2026-12-12 | §16.7 | Evaluation AI operations use `subject_id` = item response id (one active op per response), not the evaluation id | Unique active-op index would block the two passes and parallel items of one evaluation |
| DV-011 | 2026-12-13 | §17.3 API 51 | `POST /admin/demo/reset` also accepts the server-to-server bearer secret (CRON_SECRET) | Bootstrap: the first admin account is itself created by the reset (`pnpm demo:reset`); still requires demo mode and `DEMO_PASSWORD` |
| DV-012 | 2026-12-13 | §16.4 `opportunities` | Added optional `department` column (migration 0006) | Design brief screen 2 |
| DV-013 | 2026-12-13 | §13.1 | 15 UI locales on student-facing routes (EN/JA only on employer/admin) | Founder language policy D-20261213-2; additional locales are machine-translated and fall back to English |
| DV-014 | 2026-12-13 | §11 (SCR-EMP review) | Reference "Overall score", "Final score" and one-click Hire/Don't-hire not built | Conflict with §3.2 (no overall score) and FR-REV-08 (decisions after per-competency review + attestation) |
| DV-015 | 2026-12-13 | §33 E2E | Browser/API E2E run against a production build (`next build && next start`) by default; `E2E_DEV=1` uses `next dev` | Matches the demo/deploy runtime; avoids dev live-reload flakiness |
| DV-016 | 2026-12-13 | §17.3 | Added `PATCH /api/v1/me` (UI language) and `GET /employer/search` page | Language policy; design brief top search |
