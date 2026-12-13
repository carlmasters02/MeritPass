# Operations runbook

## Environments

| Environment | App | Database | AI |
|---|---|---|---|
| Local (**what runs today**) | `pnpm demo:up` (or `pnpm dev` for live reload) | Supabase in Docker, started by `pnpm demo:up` | `AI_PROVIDER=mock` (labeled simulated) or `aiand` |
| Demo / production (**planned, not deployed yet**) | Vercel, region `hnd1` (Tokyo) | Supabase project in Tokyo | `AI_PROVIDER=aiand` |

Setting up a computer (what to install, step by step) is in the README, under **Quick start**.

## Configuration

All settings live in one gitignored `.env` at the repository root, with mode 600. `apps/web/.env` points to it, created automatically by `predev`/`prebuild`/`prestart`: a symlink on Mac and Linux, and a copy refreshed on every start on Windows, where symlinks need admin rights. `pnpm demo:up` creates and repairs `.env` for local use. In Vercel, set the same names as project environment variables.

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser-safe Supabase settings |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only; used solely in `src/server/privileged` |
| `AI_PROVIDER` | `aiand` or `mock` |
| `AIAND_API_KEY`, `AIAND_BASE_URL` | ai& access (`https://api.aiand.com/v1`) |
| `AI_MODEL_ANALYSIS`, `AI_MODEL_GENERATION`, `AI_MODEL_EVALUATION`, `AI_MODEL_SUGGEST` | Model IDs (currently `google/gemma-4-31b-it`) |
| `AI_EXEMPLARS_ENABLED` | Use human-reviewed exemplars in job analysis |
| `AI_DAILY_BUDGET_USD`, `AI_PRICE_TABLE_JSON` | Budget guard and cost estimates |
| `APP_BASE_URL` | Absolute base for share links |
| `CRON_SECRET` | Bearer secret for the cron sweep and demo-reset bootstrap |
| `NEXT_PUBLIC_DEMO_MODE`, `DEMO_PASSWORD` | Enables the demo reset and sets the shared password of the synthetic demo accounts |
| `ADAPTION_API_KEY`, `ADAPTION_DATASET_ID` | Offline dataset tools only; never used by the app |

## Routine tasks

| Task | Command |
|---|---|
| Apply migrations locally | `pnpm db:reset` |
| Regenerate DB types | `pnpm db:types` |
| Start everything and verify logins | `pnpm demo:up` (also repairs `.env`, resets the demo and tests every demo login) |
| Reset the demo (≈ 4 s) | `pnpm demo:reset` (bearer), or Admin → Demo in the app |
| Test demo logins | `pnpm demo:check` |
| Verify ai& | `node tools/verify/aiand_smoke.mjs` or `tools/verify/run_live.sh aiand` |
| Verify Adaption (estimates only, no credits) | `tools/verify/run_live.sh adaption` |
| Re-run the benchmark | Bump `benchmarkId` in `tools/bench/config.json`, then `tools/bench/run.sh` |
| Regenerate student translations | `tools/i18n/run.sh [locale…]` |
| Import an Adaption export | `python -I tools/dataset/import_adaption_export.py …` then `publish_exemplars.py` |

## Cron sweep (`GET /api/v1/cron/sweep`, every 5 minutes)

The sweep:
- expires attempts past their deadline;
- marks AI operations stuck for more than 10 minutes as `TIMEOUT`;
- resumes queued evaluations whose after-response work did not start;
- prunes rate-limit buckets.

It requires `Authorization: Bearer $CRON_SECRET`.

## Demo day checklist

1. Run `pnpm demo:reset` and sign in again.
2. Confirm that Admin → AI usage shows ai& calls succeeding.
3. Do a rehearsal run. The pre-built job (published, with three evaluated applications) covers the review step if live scoring is slow.
4. If live generation fails, the recorded fallback (labeled "Recorded ai& output") or the template (labeled "Template") is used. Say so on stage.
5. Narration rules: no claims of regulatory exemption; Adaption is presented as multilingual expansion and coverage, with the benchmark reported as measured.

## Incident basics

- **Leaked key:**
  1. Rotate it in the provider console.
  2. Update `.env` and the Vercel environment variables.
  3. Redeploy.
  4. Check gitleaks history.
- **AI provider outage:** set `AI_PROVIDER=mock` only for rehearsals, never for a live demo without saying so. Prefer the recorded fallback.
- **Database:** Supabase point-in-time recovery (cloud). Locally, `pnpm db:reset` rebuilds everything from migrations.
- **Logs:** they are structured (pino) with correlation IDs (`x-correlation-id`), and secrets, emails, names and answers are redacted.
