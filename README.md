<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/meritpass-lockup-dark.png">
  <img src="docs/images/meritpass-lockup-light.png" alt="meritPass" width="340">
</picture>

**Evidence of ability, not proxies.**

🥈 2nd place, NextGen Hackacase 2026 (Case A: Beyond Borders, Japan's Workforce Transformation)

meritPass turns the job description an employer already uses into a short, practical assessment. It shows which requirements may screen out capable international students, and gives employers in Japan reviewable evidence of what each candidate can actually do. People make every decision.

[![CI](https://github.com/carlmasters02/MeritPass/actions/workflows/ci.yml/badge.svg)](https://github.com/carlmasters02/MeritPass/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-211E2A)
![Supabase](https://img.shields.io/badge/Postgres-RLS%20forced-6C4DF6)
![ai&](https://img.shields.io/badge/inference-ai%26-6C4DF6)
![Languages](https://img.shields.io/badge/student%20UI-15%20languages-5C3FE5)

[How it works](#how-it-works) · [Screens](#screens) · [Architecture](#architecture) · [Quick start](#quick-start) · [Docs](#documentation) · [Security](#security)

</div>

---

## Why meritPass

International students in Japan are often screened out by proxies before anyone sees what they can do:
- a JLPT certificate level demanded for a job whose duties are internal notes;
- "native Japanese" required for back-office work;
- résumés accepted only in Japanese;
- application forms that reject a name with diacritics or a single name.

Employers, meanwhile, rarely have evidence beyond those proxies. meritPass is the evaluation layer between them:
- **For employers:** each requirement is checked against the duties, and barriers that may be broader than the job are flagged and explained. The employer then assesses the ability itself with job-specific tasks and reviews competency-level evidence.
- **For students:** they apply from the employer's own link in their own language and keep their legal name exactly as written. They show their skills in their own words, and they see results only after a person has reviewed them.

meritPass is **not** a job board, an agency or an applicant tracking system. There is no public candidate database, no ranking and no overall score, and AI never decides. *meritPass is designed so that employers make all hiring decisions. Its regulatory classification in Japan is under review.*

## How it works

```mermaid
flowchart LR
    A["1 · Import the job<br/>description you use"] --> B["2 · AI checks each<br/>requirement against duties"]
    B --> C["3 · Possible barriers flagged<br/>and explained"]
    C --> D{{"4 · Employer decides<br/>and approves"}}
    D --> E["5 · AI generates a practical,<br/>job-specific assessment"]
    E --> F["6 · Student applies and is<br/>assessed in their language"]
    F --> G{{"7 · Employer reviews<br/>competency evidence and decides"}}
    G --> H["Student sees results<br/>with their own words as evidence"]
```

| Differentiator | What it means in the product |
|---|---|
| **Intelligent requirement analysis** | The original description sits side by side with the AI analysis. Barriers such as certificate gates, "native" wording, Japanese-only applications and fair-recruitment topics are flagged by the AI **and guaranteed by code detectors**. The employer chooses to *assess the ability instead*, keep the requirement, make it preferred, or remove it. Nothing is changed for them. |
| **Job-specific competency assessment** | Generated live from the approved competencies through a code-computed item plan. Each item is a work sample (log excerpt, email, runbook) with an answer key or a four-level rubric. Japanese is required only where the employer kept it as needed. |
| **International application accessibility** | The legal name is stored verbatim in any script. Deterministic forms (Latin letters, full-width, NFC, katakana) are approved one by one, then checked against common Japanese form constraints. The student UI comes in 15 languages. |
| **Evidence over verdicts** | Two independent AI scoring passes per answer, verbatim-quote checks and disagreement flags. Levels are given per competency; the employer opens each card, resolves each flag individually and attests before any decision. |

## Screens

<table>
<tr>
<td width="50%"><img src="docs/images/employer-dashboard-ja.png" alt="Employer dashboard in Japanese with needs-attention items, recent applicants and quick actions"/><br/><sub><b>Employer dashboard</b> (Japanese by default)</sub></td>
<td width="50%"><img src="docs/images/requirement-analysis.png" alt="Requirement analysis with the original job description on the left and the AI analysis panel on the right"/><br/><sub><b>Requirement analysis</b>: original description left, AI panel right</sub></td>
</tr>
<tr>
<td><img src="docs/images/evidence-review.png" alt="Evidence review with per-competency evidence, answer viewer and locked decision cards"/><br/><sub><b>Evidence review</b>: per-competency evidence, decisions locked until the review is complete</sub></td>
<td><img src="docs/images/student-name-vi.png" alt="Student name screen in Vietnamese with legal name, approved forms and compatibility check"/><br/><sub><b>Name screen</b> in Vietnamese: legal name verbatim, approved forms, compatibility check</sub></td>
</tr>
<tr>
<td><img src="docs/images/public-opportunity.png" alt="Public job page reached from the employer's link"/><br/><sub><b>Public job page</b> reached from the employer's own link</sub></td>
<td><img src="docs/images/admin-datasets.png" alt="Admin dataset card with Adaption provenance and benchmark table"/><br/><sub><b>Dataset card and benchmark</b>, reported as measured</sub></td>
</tr>
</table>

<sub>All organizations, people and answers are synthetic. Screenshots come from the local demo running the mock provider, so AI artifacts are labeled "Simulated output". With `AI_PROVIDER=aiand` they read "Generated by ai& (model)".</sub>

## Architecture

```mermaid
flowchart LR
    subgraph Client
      B["Browser<br/>employer · student · admin"]
    end
    subgraph App["Next.js 16 app<br/>(today: your computer · planned: Vercel, Tokyo)"]
      PX["proxy.ts<br/>locale · session · CSP"]
      RT["API routes<br/>Zod → authz → service"]
      SV["services"]
      PRV["privileged<br/>(service role, actor re-checked)"]
      AIL["AI layer<br/>strict schemas · rule checks · repair<br/>budget · labels"]
    end
    DB[("Supabase Postgres + Auth<br/>(today: in Docker on your computer · planned: Supabase cloud, Tokyo)<br/>RLS forced on all 36 tables<br/>definer workflow functions<br/>append-only audit")]
    AIAND["ai&<br/>live inference"]
    ADP["Adaption<br/>offline dataset expansion"]
    B --> PX --> RT --> SV
    SV --> DB
    SV --> PRV --> DB
    SV --> AIL --> AIAND
    ADP -. "reviewed exemplars<br/>(synthetic only)" .-> DB
```

**Where it runs today:** on the computer that runs `pnpm demo:up`. The app runs locally, the database runs in Docker, and only the AI calls (ai&) go over the internet. Hosting on Vercel and Supabase's cloud is planned but not set up yet; nothing is deployed.

The full diagrams are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): request lifecycle, AI operation lifecycle, evaluation pipeline, state machines, data model, security layers, identity engine, dataset pipeline, i18n and deployment.

### Tech stack

| Layer | Choice |
|---|---|
| App | Next.js 16 (App Router, Turbopack), React 19, TypeScript 5.9 (strict) |
| UI | Tailwind CSS 4 with design tokens, Urbanist + Zen Kaku Gothic New + Be Vietnam Pro, lucide icons, next-intl (15 locales) |
| Data | Supabase Postgres + Auth, row-level security, `SECURITY DEFINER` workflow functions, pgTAP |
| Contracts | Zod 4 schemas shared by the API and the AI (`packages/contracts`) |
| Identity | `packages/identity-kit`: pure TypeScript, no app dependencies |
| AI | ai& (OpenAI-compatible, strict JSON schema); Adaption SDK 0.21 (offline tools) |
| Quality | Vitest, Playwright (API, browser, axe), ESLint, gitleaks, Dependabot, GitHub Actions |

## Sponsors

| Sponsor | Role | Status |
|---|---|---|
| **ai&** | All live inference: requirement analysis, assessment generation, two-pass scoring, katakana suggestions, plus machine translation of the student UI | Verified live (gate A1). In the final run-through every live call succeeded: analysis 4/4, generation 3/3, scoring 22/22 |
| **Adaption** | Offline multilingual dataset expansion (EN → JA/VI), localization and evaluation coverage for requirement classification | Verified through credit estimates (V1–V3, gate A2). Preliminary benchmark: **no measurable difference** between no examples, team examples and team + Adaption examples, reported as measured in [docs/benchmark.md](docs/benchmark.md). Paid processing (V4) completed on 30 synthetic rows; its rephrased labels did not keep the label schema (0/30), so it is recorded but not used |

## Quick start

Four steps. You only do steps 1 and 2 once per computer. No coding knowledge needed: copy each command, paste it into Terminal, and press **Enter**.

> **What is "Terminal"?** The app where you type commands.
> - **Mac:** press **Cmd + Space**, type `Terminal`, press **Enter**.
> - **Windows:** press the **Start** key, type `PowerShell`, press **Enter**.
> - **Linux:** open your Terminal app.

### Step 1: Install these first (one time per computer)

| Install | Why | Where to get it | Check it worked (type in Terminal) |
|---|---|---|---|
| **Git** | Downloads the code and updates | **Mac:** type `git --version` in Terminal; if it isn't installed, a window offers to install it, so click **Install**. **Windows:** [git-scm.com/download/win](https://git-scm.com/download/win), keep all the default options. **Linux:** your package manager, for example `sudo apt install git`. | `git --version` shows a version |
| **Node.js, version 24** | Runs the app | [nodejs.org/en/download](https://nodejs.org/en/download): pick **v24** from the version menu, then the installer for your system. **Use version 24 exactly.** Newer versions (25, 26…) are rejected by this project. | `node --version` shows `v24.` something |
| **pnpm** | Installs the app's packages | Comes with Node. Run `corepack enable` once. **Windows:** right-click PowerShell and choose **Run as administrator** for this one command. **Mac/Linux:** if it says "permission denied", run `sudo corepack enable`. | `pnpm --version` shows `9.15.4`. If it asks to download pnpm, type `Y`. |
| **Docker Desktop** | Runs the app's database on your computer | [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop/). **Mac:** choose "Apple chip" or "Intel chip" to match your Mac. **Windows:** restart if the installer asks. **Linux:** Docker Engine. Then **open Docker Desktop**, accept the terms, and wait until it says the engine is running. | `docker info` prints details without "Cannot connect" |
| **A web browser** | To use the app | Chrome, Edge, Firefox or Safari | — |

Your computer needs about **10 GB of free disk space**. **8 GB of RAM or more** is recommended. The first start downloads the database, so it also needs internet.

**Not needed** to run the demo: Python (only for the dataset tools), or any Supabase or Vercel account. The database runs inside Docker on your own computer.

**Check everything at once.** Each line should print a version, with no errors:

```bash
git --version
node --version
pnpm --version
docker info
```

### Step 2: Get the code (one time)

```bash
cd Desktop
git clone https://github.com/carlmasters02/MeritPass.git
cd MeritPass
```

This creates a `MeritPass` folder on your Desktop.

**Windows:** if `cd Desktop` says the path cannot be found, your Desktop is inside OneDrive. Use `cd OneDrive\Desktop` instead, and the same path later in "Every time after that".

### Step 3: Start it

Open **Docker Desktop** first, then in Terminal, inside the `MeritPass` folder:

```bash
pnpm install
pnpm demo:up
```

**The first time takes several minutes**, because it downloads the database and builds the app; after that, about 1 minute. `pnpm demo:up` does everything for you:
1. checks Node.js and Docker;
2. starts the database;
3. creates the settings file (`.env`);
4. builds and starts the app;
5. loads fresh demo data;
6. **tests every demo login**.

It is ready when you see **"All 6 demo accounts can sign in."**

### Step 4: Open it

`pnpm demo:up` prints these links and the **password for this computer**. Every computer gets its own, so use the one printed on yours.

- **Employer:** [http://localhost:3000/en/auth/sign-in](http://localhost:3000/en/auth/sign-in), sign in as `sato.haruka@asanoha.example.jp`.
- **Student**, in a second tab: [http://127.0.0.1:3000/en/auth/sign-in](http://127.0.0.1:3000/en/auth/sign-in), sign in as `kalinda@students.example.jp`.

The two different addresses keep both people signed in at the same time. For a click-by-click demo, follow [LIVEDEMO.md](LIVEDEMO.md).

### Every time after that

1. Open **Docker Desktop**.
2. Open Terminal and go to the project folder: `cd Desktop/MeritPass`. If you work on your own branch, switch to it first, for example `git switch jason`.
3. Run:

   ```bash
   git pull
   pnpm install
   pnpm demo:up
   ```

To stop the app: `pnpm demo:down`. To test the logins again: `pnpm demo:check`.

### If something goes wrong

| You see | Do this |
|---|---|
| `git`, `node`, `pnpm` or `docker`: "command not found" / "is not recognized" | Install it (Step 1), then **close Terminal and open a new one** |
| `ERR_PNPM_UNSUPPORTED_ENGINE` or "Unsupported engine" during `pnpm install` | You have the wrong Node.js version. Install **version 24** (Step 1), reopen Terminal and run `pnpm install` again. |
| `corepack enable` fails with "permission denied" or "EPERM" | **Mac/Linux:** run `sudo corepack enable`. **Windows:** run it in PowerShell opened with **Run as administrator**. If it still fails: `npm install -g pnpm@9.15.4` |
| Windows: "running scripts is disabled on this system" | Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, answer `Y`, and try again |
| "Cannot connect to the Docker daemon", or `pnpm demo:up` says Docker is not running | Open **Docker Desktop**, wait until it is running, run `pnpm demo:up` again |
| `pnpm demo:up` says **STOPPED** | It explains the problem in plain words. Do what it says, then run `pnpm demo:up` again. |
| "Something else is using port 3000" | Close the other app, or use another port. **Mac/Linux:** `PORT=3001 pnpm demo:up`. **Windows:** `$env:PORT=3001; pnpm demo:up` |
| "Email or password is incorrect" | Use the password `pnpm demo:up` printed **on this computer**. Run `pnpm demo:check` to see it again. |
| Signing in takes a few seconds | Normal for the local database on some networks |

### For developers

**Manual setup** (what `pnpm demo:up` automates):

```bash
cp .env.example .env                 # fill in values; .env is gitignored
pnpm exec supabase start             # local Postgres + Auth; copy its API URL and keys into .env
pnpm db:reset                        # migrations + reviewed exemplars (deletes all accounts)
pnpm dev                             # http://localhost:3000 (live reload)
```

**Demo data.**
1. In `.env`, set:
   - `NEXT_PUBLIC_DEMO_MODE=true`;
   - a `DEMO_PASSWORD` of at least 12 characters;
   - a `CRON_SECRET`;
   - `APP_BASE_URL` (default `http://localhost:3000`).
2. Start the app.
3. Run:

```bash
pnpm demo:reset   # ≈ 4 s; synthetic orgs, accounts, a draft job and a published job with three applications
```

The reset re-creates every demo account. The three seeded applications are then evaluated in the background by the configured AI provider; with `AI_PROVIDER=aiand`, these are live calls.

Run `pnpm demo:reset` again whenever you need to:
- start a demo from a clean state;
- apply a changed `DEMO_PASSWORD` (restart the app first);
- recover after `pnpm db:reset`, which deletes all accounts.

Sign in at `http://localhost:3000/en/auth/sign-in`. All demo accounts share `DEMO_PASSWORD` from **this computer's** `.env`: each computer has its own, and `pnpm demo:up` prints it.

To be signed in as the employer and the student **at the same time in one browser**, use two addresses: `http://localhost:3000` for the employer tab and `http://127.0.0.1:3000` for the student tab. The browser keeps one sign-in per address, so two tabs on the same address sign each other out. For a scripted walkthrough, follow [LIVEDEMO.md](LIVEDEMO.md).

| Role | Email | Opens in |
|---|---|---|
| Employer | `sato.haruka@asanoha.example.jp` | Japanese employer dashboard |
| Employer | `hr@kitanoumi.example.jp` | Japanese employer dashboard |
| Students | `anh@students.example.jp`, `kalinda@students.example.jp`, `maria@students.example.jp` | Student portal, in the language of the sign-in page |
| Admin | `admin@meritpass.example.jp` | Japanese admin pages |

- **Languages.** Employers and admins open in Japanese, the product default. The **English** button in the top bar switches the language and remembers it until the next `demo:reset`.
- **Sign-in limit.** Sign-in is limited to 10 attempts per 15 minutes per IP address.
- **Slow first request.** With local Supabase on some networks, the first request after a pause can take several seconds.

**Live AI.** Set `AI_PROVIDER=aiand` and `AIAND_API_KEY` in `.env`, then run `pnpm demo:up`. It:
- checks that ai& accepts the key (this only lists models, so it costs nothing);
- restarts the app if `.env` changed;
- ends by **verifying from the app's own records** which provider scored the sample applications. It prints "AI: LIVE ai& … Verified" or "AI: OFFLINE MOCK".

`pnpm demo:check` repeats that check. With `AI_PROVIDER=mock`, or with no key, every AI step runs offline with clearly labeled simulated output. More tips are in [LIVEDEMO.md](LIVEDEMO.md).

## Testing

```bash
pnpm lint         # ESLint + "every API route calls an authz helper" check
pnpm typecheck
pnpm test         # unit: contracts, identity-kit, web (scoring, aggregation, detectors, template, AI runner, security)
pnpm test:db      # pgTAP: RLS matrix + full workflow with deny cases (90 assertions)
pnpm test:e2e     # Playwright on a production build: API thin slice, demo reset,
                  # browser run-through of both portals + axe (0 serious/critical)
E2E_AI_PROVIDER=aiand pnpm test:e2e   # the same against live ai&, including live generation
```

| Suite | Result at the last run |
|---|---|
| Unit | 64 passed |
| Database (pgTAP) | 90/90 |
| E2E, mock | 3/3 passed (2 live-only skipped) |
| E2E, live ai& | 5/5 passed |
| Accessibility (axe, both portals) | 0 serious or critical violations |

## Project structure

```text
apps/web            Next.js app: portals, API (52 routes), AI layer, services, tests
packages/contracts  Zod contracts shared by the API and the AI
packages/identity-kit  Name validation, deterministic forms, compatibility checks
supabase/           Migrations (schema, RLS, functions, workflow, demo reset) and pgTAP tests
tools/              Sponsor verification, dataset import, benchmark, i18n, demo reset
docs/               Architecture, AI, security, legal, operations, design, decisions, progress
PROJECT_SPEC.md     The authoritative product and engineering specification
```

## Documentation

| Document | Contents |
|---|---|
| [AGENTS.md](AGENTS.md) | Start here if you are a coding agent or new teammate: reading order, rules, repo map, commands |
| [LIVEDEMO.md](LIVEDEMO.md) | Step-by-step live demo script anyone can follow |
| [PROJECT_SPEC.md](PROJECT_SPEC.md) | Product and engineering specification (v1.1.1) |
| [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md) | Plain-language, step-by-step walkthrough of what happens under the hood (slide-ready) |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System diagrams and data flows |
| [docs/AI.md](docs/AI.md) | AI steps, validation, labels, sponsors |
| [docs/benchmark.md](docs/benchmark.md) | Preliminary benchmark, reported as measured |
| [docs/design-system.md](docs/design-system.md) | Tokens, the "stamp", adapted reference patterns, accessibility rules |
| [docs/I18N.md](docs/I18N.md) | Languages, fallback and translation workflow |
| [docs/OPERATIONS.md](docs/OPERATIONS.md) | Configuration, runbooks, demo-day checklist |
| [docs/legal/](docs/legal/README.md) | Terms of Use, Privacy Policy, Accessibility statement and AI notice (EN/JA drafts, also shown in the app) |
| [docs/LEGAL.md](docs/LEGAL.md) | Legal overview: what is in place, what to fill before launch, what needs a lawyer |
| [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) | Licenses of every production dependency and the bundled fonts |
| [SECURITY.md](SECURITY.md) | Reporting and controls overview |
| [docs/security-checklist.md](docs/security-checklist.md) | Control-by-control status |
| [docs/DECISIONS.md](docs/DECISIONS.md) · [docs/DEVIATIONS.md](docs/DEVIATIONS.md) · [docs/PROGRESS.md](docs/PROGRESS.md) | Decision log, spec deviations, delivery status |
| [CONTRIBUTING.md](CONTRIBUTING.md) · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | How to contribute |

## Security

The defenses are layered:
- Row-level security forced on every table, and `SECURITY DEFINER` workflow functions with explicit identity checks.
- An append-only audit log, and immutable published content.
- Zod contracts and an authorization helper on every route, with same-origin checks on mutations.
- CSP with nonces, rate limits, and redacted logs.
- AI output treated as untrusted until validated.

Report vulnerabilities privately; see [SECURITY.md](SECURITY.md).

## Roadmap

Built in a hackathon sprint and placed 2nd. What is still open, stated plainly:

- **Quality and fairness:**
  - Japanese UI fluency review by a native speaker.
  - Native review of the machine-translated student languages (they are labeled as unreviewed in the app).
  - The fairness equivalence suite and a held-out evaluation set (§25.6, §21.7), reported as measured.
  - Using Adaption output as exemplars once it keeps the label schema (V4 output: 0/30 in schema, so none imported).
- **Hosting:** the app runs locally today (Next.js plus Supabase in Docker). Vercel and a Tokyo Supabase project are planned, not deployed.
- **Product:**
  - Organization profile editing and team invitations.
  - Assessment item add and reorder, and per-item regeneration.
  - Side-by-side compare view.
  - Data deletion UI.
  - Native-reviewed translations of assessment content.

## License

No open-source license has been chosen. All rights are reserved by the meritPass team: the code is public to read, but it may not be reused without permission. Third-party licenses are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), and the product's draft policies are in [docs/legal/](docs/legal/README.md).

<div align="center"><sub>Qualified people deserve the opportunity to demonstrate their abilities, and employers deserve reliable evidence of those abilities.</sub></div>
