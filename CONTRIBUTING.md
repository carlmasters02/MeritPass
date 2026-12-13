# Contributing to meritPass

Thanks for helping. meritPass makes hiring fairer for international students, so a change to the product is also a change to how real people are judged. Please read this guide before opening a pull request.

## Ground rules

1. **The spec decides.** [`PROJECT_SPEC.md`](PROJECT_SPEC.md) is authoritative. If a change needs a different contract, update the spec in the same PR and record it in [`docs/DEVIATIONS.md`](docs/DEVIATIONS.md).
2. **Never weaken the protected requirements** (spec §2A.7):
   - server-side authorization and RLS;
   - accessibility on the demo paths;
   - live ai& for analysis and evaluation;
   - per-competency human review with individual flag resolution, attestation, and no bulk confirmation;
   - legal names stored exactly as entered;
   - honest labels and measured results.
3. **AI is advisory.** No feature may let AI select, rank, reject or message candidates about outcomes. There is no overall score anywhere.
4. **Label every AI output** with its source: live ai&, simulated, recorded or template. Never present a mock or recording as live.
5. **Claims rule.** Do not write that meritPass is exempt from licensing or notification, is "not regulated", or is compliant because employers decide. Approved phrasing: *"meritPass is designed so that employers make all hiring decisions. Its regulatory classification in Japan is under review."*
6. **Synthetic data only.** No real personal data in code, fixtures, screenshots, logs or anything sent to a sponsor.

## Development setup

**Install first:** **Git**, **Node.js 24** (exactly: newer versions are rejected), **pnpm 9.15.4** (`corepack enable`) and **Docker Desktop**. Python 3.12 or later is needed only for the dataset and verification tools. The README's **Quick start, Step 1** has download links, and a check command for each tool.

**Quickest way to a working app:**

```bash
pnpm install
pnpm demo:up        # database, .env, build, start, demo data, and a login test of every demo account
```

**Manual setup**, for development with live reload:

```bash
cp .env.example .env              # fill in values; never commit .env (pnpm demo:up can fill the local ones for you)
pnpm exec supabase start          # local Postgres + Auth (Docker)
pnpm db:reset                     # migrations + seed exemplars (deletes all accounts)
pnpm dev                          # http://localhost:3000
pnpm demo:reset                   # synthetic demo accounts (needs DEMO_PASSWORD, NEXT_PUBLIC_DEMO_MODE=true)
```

`AI_PROVIDER=mock` runs every AI step offline with labeled simulated output. Set `AI_PROVIDER=aiand` and `AIAND_API_KEY` for live inference. Restart the app after changing `next.config.ts` or `.env`; `pnpm demo:up` does this automatically.

## Before you open a pull request

```bash
pnpm lint          # ESLint + API authorization check (SEC-01)
pnpm typecheck
pnpm test          # unit tests (contracts, identity-kit, web)
pnpm test:db       # pgTAP: RLS matrix + workflow deny cases
pnpm test:e2e      # Playwright: API thin slice, demo reset, browser run-through of both portals + axe
```

E2E builds and starts the production server by default. Add `E2E_DEV=1` to run against `next dev`, or `E2E_AI_PROVIDER=aiand` to run live.

## Conventions

- **Branches:** use `<type>/<area>-<short-desc>`, for example `feat/review-compare-view` or `fix/attempt-deadline`. Open PRs against `dev`; `main` only receives reviewed merges.
- **Commits:** follow Conventional Commits (`feat(area): …`, `fix(area): …`, `docs: …`). Reference requirement IDs in the body, for example `Implements FR-REV-08`.
- **API routes:** each one is a Zod parse, then an authorization helper, then a service call. Put contracts in `packages/contracts`.
- **Database:** use one migration per PR and never edit a merged migration. Regenerate types with `pnpm db:types`. State changes belong in `SECURITY DEFINER` functions that write audit events. Add pgTAP cases for new policies.
- **Server code** lives under `apps/web/src/server`. The service-role client is imported only in `src/server/privileged`, and pages call services, never privileged modules.
- **UI:**
  - Use design tokens only (`src/styles/tokens.css`) and kit components (`src/components/ui`). See [`docs/design-system.md`](docs/design-system.md).
  - No raw hex values.
  - The stamp style is only for primary actions, selection and decisions.
- **Strings:**
  - Put UI text in `apps/web/messages/{en,ja}.json`.
  - Student-facing namespaces are machine-translated into 13 more languages by `tools/i18n/run.sh`. Re-run it after changing them, and mark reviewed languages in the file's `_meta`.
- **Accessibility:** every input has a visible label, focus stays visible, and status never relies on color alone. The axe check in E2E must stay at zero serious or critical violations.

## Reviews

- Changes to migrations, auth, RLS or AI contracts need two approvals; everything else needs one.
- Reviewers check the claims rule on any user-facing text.
- Benchmark and fairness results are reported as measured, including null or negative results.
