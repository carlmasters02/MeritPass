# AGENTS.md: start here

This file is for **every coding agent and every teammate** who works on meritPass: Claude, Codex, Cursor, Copilot, or a person. Read it fully before you change anything. It tells you:
- what to read, and in what order;
- the rules that must never be broken;
- how the code is laid out;
- how to prove your work is done.

## 1. What meritPass is (30 seconds)

meritPass is recruitment-accessibility software for Japanese employers hiring international students. It does four things:
1. **Checks the job description.** It checks each requirement in an employer's job description against the actual duties, and flags barriers that are broader than the job, such as a JLPT certificate gate or Japanese-only résumés.
2. **Builds a test.** It generates a practical, job-specific assessment.
3. **Lets students apply without barriers.** Students apply in 15 languages, with their legal name kept exactly as written.
4. **Gives evidence for each ability.** The employer gets competency-level evidence, scored twice by AI, and **a person reviews it and decides**.

It is not a job board, an agency or an applicant tracking system. There is no overall score, no ranking, and AI never decides.

## 2. Read before you start (in this order)

1. **[README.md](README.md):** the product, the screens, the quick start and the demo accounts.
2. **This file**, to the end.
3. **[PROJECT_SPEC.md](PROJECT_SPEC.md):** the authoritative specification (v1.1.1). Always read:
   - §1 (governance and change process);
   - §2A (the hackathon-critical track, its schedule and the protected requirements S-1 to S-6);
   - §7 (scope and non-goals);
   - §30 (phases).

   Then use its table of contents to read **only the sections your task touches**.
4. **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md):**
   - system context;
   - the request lifecycle;
   - the AI operation lifecycle;
   - the evaluation pipeline;
   - the state machines;
   - the data model;
   - security layers;
   - the repository layout.
5. **[docs/AI.md](docs/AI.md):** where AI is used, how its output is validated, provenance labels, and the sponsors (ai&, Adaption).
6. **[docs/design-system.md](docs/design-system.md):** tokens, components, layout and accessibility rules. Read this before any UI work.
7. **[docs/I18N.md](docs/I18N.md):** the locales, the English fallback, and how translations are generated and verified.
8. **Current state:**
   - [docs/PROGRESS.md](docs/PROGRESS.md): the gate status and the dated log;
   - [docs/DECISIONS.md](docs/DECISIONS.md): every founder decision;
   - [docs/DEVIATIONS.md](docs/DEVIATIONS.md): where the build differs from the spec, and why.
9. **[LIVEDEMO.md](LIVEDEMO.md):** the end-to-end user journey, click by click. It is the fastest way to understand how the product behaves.
10. **[CONTRIBUTING.md](CONTRIBUTING.md)** and **[SECURITY.md](SECURITY.md).**
11. **The code itself.** Start from the area you will touch (map in §4). Read the existing patterns before writing new ones.

If the documents and the code disagree, the spec wins, then the decision log. Raise the mismatch rather than guessing.

## 3. Rules that are never broken

These come from the spec's protected requirements and from founder decisions. Breaking one is a bug, even if the tests pass.

**Product**
- **AI never decides hiring outcomes.** It prepares evidence, and a person decides. Write "the employer decides", never "the AI decides".
- **No ranking or scores.** There is no overall score, no ranking, no match percentage, no shortlist, no "best candidate" and no candidate database.
- **Results only after human review.** Students see results only after the employer completes the review: each competency reviewed, every flagged score resolved individually, and the attestation ticked (FR-REV-08, FR-REV-10, FR-RES-01). **Never add bulk confirmation.**
- **Nothing is changed for the employer.** Flagged requirements are only suggestions; the employer chooses to keep, make preferred, assess instead or remove.
- **Names are never altered.** The legal name is stored exactly as typed, in any script. Other forms (Latin letters, full-width, katakana) come from deterministic code in `packages/identity-kit`, and the student approves each one.
- **Never claim regulatory exemption** or legal approval in any text (§27.1). The legal documents are drafts (see `docs/LEGAL.md`); a change to their meaning needs a new `LEGAL_VERSION`, which the consent flow then records.
- **Never present simulated, recorded or template AI output as live.** Provenance badges say which it is.
- **Report as measured.** Benchmarks and fairness results are reported as measured, including null or negative results. Never invent figures.
- **Out of scope:** never build P1/P2 items, `[FUTURE]` items or §7.4 non-goals (marketplace, ATS, automated hiring decisions) without a recorded founder decision.

**Engineering**
- **Server code location.** Server-only code lives under `apps/web/src/server`. The service-role database client is used **only** in `apps/web/src/server/privileged`.
- **API route order.** Every API route does three things in order: parse the input with Zod (contracts in `packages/contracts`), call an authorization helper (`src/server/authz.ts`), then call a service. Lint enforces the authz call.
- **AI output is untrusted.** Validate it with Zod and rule checks before writing anything. Prompts treat user text as data, inside delimiters.
- **Database access is protected by row-level security (RLS).** Any schema change needs a migration in `supabase/migrations` and pgTAP tests in `supabase/tests`.
- **UI text goes in `apps/web/messages/{locale}.json`.** English and Japanese are required. The other 13 languages fall back to English until they are machine-translated and verified (`tools/i18n`).
- **Colours and shapes come from design tokens** (`apps/web/src/styles/tokens.css`), never raw hex in components. Meet WCAG AA, and keep focus visible.
- **No real personal data**, anywhere. Only synthetic data goes to Adaption.
- **No secrets in code, logs or commits.** Keys live in the gitignored `.env`.
- **No paid Adaption operation without founder approval.** The approved budget is 50 credits (D-20261213-3).
- **No AI co-author trailers** or AI contributor credit in commits (D-20261213-6).

## 4. Repository map

| Path | What lives there |
|---|---|
| `apps/web` | The Next.js 16 app (App Router), both portals plus the public pages |
| `apps/web/src/app/[locale]/(app)` | Signed-in screens: `employer/`, `student/`, `admin/`, `dashboard/` (router) |
| `apps/web/src/app/[locale]/(public)` | Landing, sign-in and sign-up, and the public job page `o/[code]` |
| `apps/web/src/app/api/v1` | REST API routes (each one: Zod, then authz, then a service) |
| `apps/web/src/server/services` | Business logic: analysis, requirements, assessments, applications, review, share links, identity |
| `apps/web/src/server/ai` | AI operations: provider adapters (ai&, mock), prompts, validation, budget, the `run-operation` lifecycle |
| `apps/web/src/server/privileged` | The only code allowed to use the service-role key: AI operation records, cron jobs, demo reset, exemplars, rate limits, the public job page and student-safe views |
| `apps/web/src/server/authz.ts`, `guards.ts` | Session, role and organisation checks for routes and pages |
| `apps/web/src/components` | UI: `ui/` (primitives, signals), `layout/` (shell, nav, wordmark), plus `employer/`, `review/`, `student/`, `forms/`, `admin/` |
| `apps/web/src/styles` | `tokens.css` (the design system) and `globals.css` |
| `apps/web/messages` | UI strings for 15 locales |
| `apps/web/tests/e2e` | Playwright tests, with axe accessibility checks on every screen |
| `packages/contracts` | Shared Zod schemas and enums: the API contracts |
| `packages/identity-kit` | Deterministic name transforms and the form-compatibility checks |
| `supabase/migrations` | Schema, RLS policies, SQL functions (including `demo_reset`) |
| `supabase/tests` | pgTAP tests: the RLS matrix and the full workflow with deny cases |
| `tools/verify` | Sponsor verification scripts (ai&, Adaption) |
| `tools/dataset`, `tools/bench` | Adaption dataset pipeline and the benchmark |
| `tools/i18n` | Translation (ai&) and independent machine verification |
| `tools/demo` | `reset.sh`, which reseeds the demo through the API |
| `docs/` | Architecture, AI, design system, decisions, progress, deviations, operations, legal |

## 5. How it works (one minute)

1. **Requests:** browser → `src/proxy.ts` (locale, session refresh, CSP; *not* authorization) → page or API route → Zod → authz → service → Supabase Postgres, where RLS enforces who sees what.
2. **AI operations:** a service calls `run-operation`. The steps are:
   1. check the budget and rate limits;
   2. minimise and delimit the input;
   3. call the provider (ai& live, or mock), using a strict JSON schema;
   4. validate the result (Zod plus rule checks);
   5. store it with its provenance label.

   Failures are recorded and never shown as success.
3. **Evaluation:** a submitted attempt queues an evaluation, which runs as follows:
   1. Choice items are scored by code.
   2. Written answers are scored **twice** by AI against the rubric.
   3. Code checks the quoted evidence and the agreement between the two passes; disagreements and policy issues raise **flags**.
   4. The employer reviews each competency and resolves each flag, then attests. Only then are results released to the student.
4. **Identity:** the legal name is stored verbatim. `identity-kit` derives the other forms, the student approves them, and the compatibility checks simulate common Japanese form rules.

The diagrams are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## 6. Run it locally

**Install first:** **Git**, **Node.js 24** (exactly: newer versions are rejected), **pnpm 9.15.4** (`corepack enable`) and **Docker Desktop**. Download links and check commands are in [README.md](README.md), **Quick start, Step 1**. `pnpm demo:up` itself stops with a plain-language message if Node.js is not version 24 or Docker is not running.

**Quickest:**

```bash
pnpm install
pnpm demo:up      # database, .env repair, build if code changed, start, demo reset, login test, live-AI check
```

- `pnpm demo:check` re-tests the logins and the AI mode.
- `pnpm demo:down` stops the app.
- Demo accounts and the sign-in URLs are in [README.md](README.md).

**Manual**, for live reload or debugging:

```bash
cp .env.example .env              # fill in values; never commit .env
pnpm exec supabase start          # local Postgres + Auth (Docker)
pnpm db:reset                     # migrations + reviewed exemplars  (WARNING: deletes all accounts)
pnpm dev                          # http://localhost:3000, live reload
pnpm demo:reset                   # synthetic demo orgs, accounts, jobs and applications (~4 s)
```

Set `AI_PROVIDER=aiand` for live AI, or `mock` for offline work; the mock's output is labeled simulated.

**Known local pitfalls**
- **Slow first request.** On some networks, the first request after a few seconds of quiet stalls for about 4 s. The cause is a DNS lookup inside the local Supabase gateway (Kong). It is not an app bug.
- **Never modify, reload or restart the Supabase containers by hand.** A `kong reload` as root once broke the whole API.
- **Sign-in limit.** Sign-in allows 10 attempts per 15 minutes per IP address, and every local request shares one IP. Tests spoof `x-forwarded-for` to avoid hitting it. To reset the counter locally:

  ```bash
  docker exec supabase_db_meritpass psql -U postgres -c "delete from rate_limit_buckets where key like 'auth:%'"
  ```
- **`pnpm db:reset` deletes every account.** Follow it with `pnpm demo:reset`.
- **Ports.** Only run one app server at a time on this machine; memory is limited. E2E builds and serves on port 3100. The app usually runs on 3000.

## 7. Verify your work

| Check | Command | Needs |
|---|---|---|
| Lint, including the "every API route calls authz" check | `pnpm lint` | — |
| Types | `pnpm typecheck` | — |
| Unit tests | `pnpm test` | — |
| Database and RLS (pgTAP) | `pnpm test:db` | Local Supabase running |
| End to end, with axe on every screen | `pnpm test:e2e` (mock AI); `AI_PROVIDER=aiand E2E_AI_PROVIDER=aiand pnpm test:e2e` (live) | Local Supabase; builds and serves on :3100 |
| Legal texts and their Markdown copies in sync | Edit `apps/web/src/content/legal/{en,ja}.ts`, then `pnpm legal:export` (a unit test fails if `docs/legal/` is stale) | — |
| Third-party license notices | `pnpm legal:notices` after adding or upgrading a dependency | `pnpm install` done |
| Phone layouts (no horizontal overflow) | `BASE=http://localhost:3000 node apps/web/scripts/check-mobile-overflow.mjs` (run in `apps/web`) | App running, demo seeded |

CI runs lint, typecheck, unit tests, a dependency audit, the build, the pgTAP tests and a secrets scan on every push.

## 8. Team workflow

- **Branches.** Each teammate has a branch: `carl`, `jason`, `bristy`, `snigdha`. `main` is the integrated, demo-ready branch and `dev` mirrors it. Work on your own branch, and pull `main` into it often.
- **Before merging into `main`:** every check in §7 that your change touches must pass locally, and CI must be green. Fast-forward when possible. Never force-push `main`.
- **Commits.** Make them small and focused, using conventional prefixes (`feat`, `fix`, `docs`, `test`, `chore`) and a scope: `fix(auth): …`.
- **Record what you did:**
  - Tick the task in `docs/PROGRESS.md`, with its requirement IDs.
  - If you deviate from the spec, add an entry to `docs/DEVIATIONS.md`.
  - If a contract or the spec must change, edit `PROJECT_SPEC.md` in the same change (§1.4).
  - Founder decisions go in `docs/DECISIONS.md`, quoted exactly.
- **When a decision belongs to the founder** (scope, budget, claims, brand, anything paid), stop and ask; don't decide it yourself.

## 9. Definition of done

- [ ] The change does what was asked, and nothing beyond it.
- [ ] No rule in §3 is broken.
- [ ] The relevant checks in §7 pass, and you saw them pass. Don't assume.
- [ ] Any new UI text exists in English and Japanese, and other locales fall back cleanly.
- [ ] UI changes use tokens and pass axe, with visible focus and 390 px layouts that don't overflow.
- [ ] `PROGRESS.md`, `DEVIATIONS.md` and `DECISIONS.md` are updated where relevant.
- [ ] No secrets, no real personal data, no AI co-author trailers.
- [ ] Results are reported honestly, including what failed or was skipped.
