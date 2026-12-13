# Architecture

meritPass is a modular monolith: one Next.js application, a Supabase Postgres database with row-level security on every table, and two AI sponsors with different roles.
- **ai&** runs every live inference.
- **Adaption** is used offline for multilingual dataset expansion and evaluation coverage.

The authoritative specification is [`PROJECT_SPEC.md`](../PROJECT_SPEC.md). This document explains how the running system fits together.

---

## 1. System context

```mermaid
flowchart LR
    E["Employer<br/>(HR, hiring manager)<br/>Japanese UI by default"]
    S["International student<br/>15 UI languages"]
    A["Platform admin"]
    MP["meritPass<br/>Next.js (planned host: Vercel, Tokyo)"]
    DB[("Supabase Postgres<br/>Auth · RLS · definer functions")]
    AI["ai&<br/>OpenAI-compatible inference<br/>(analysis · generation · scoring · katakana)"]
    AD["Adaption<br/>(offline only)<br/>translate · localize · adapt"]
    CH["Employer's own channels<br/>careers page · job board · university"]

    E -- "paste JD, decide, review evidence" --> MP
    S -- "apply via link, assessment, results" --> MP
    A -- "usage, datasets, demo reset" --> MP
    E -- "posts share link" --> CH -- "candidate opens link" --> S
    MP <--> DB
    MP -- "minimized text, strict JSON schema" --> AI
    AD -. "reviewed exemplars (synthetic data only)" .-> DB
```

meritPass is not a job board. Candidates arrive through the employer's own link, and there is no public candidate database, search or ranking. meritPass is designed so that employers make all hiring decisions; its regulatory classification in Japan is under review (see [LEGAL.md](LEGAL.md)).

## 2. The recruitment transformation workflow

```mermaid
flowchart TB
    subgraph EMP["Employer portal (ja / en)"]
      S1["1 · Import existing job description"]
      S2["2 · AI analyzes each requirement<br/>against the listed duties"]
      S3["3 · Requirements that may exceed the duties<br/>are flagged and explained<br/>(code detectors guarantee known barriers)"]
      S4{{"4 · Employer decides each flag<br/>assess instead · keep · preferred · remove<br/>→ approves (stamped, audited)"}}
      S5["5 · AI generates a practical assessment<br/>from approved competencies → review → publish"]
      SH["Share link (shown once, hash stored)"]
    end
    subgraph STU["Student portal (15 languages)"]
      S6["6 · Accessible application<br/>legal name verbatim · approved forms · consent<br/>timed assessment with autosave"]
    end
    subgraph EVAL["Evaluation (system)"]
      SC["Choice items scored by code<br/>text items scored twice by ai&<br/>quotes verified · disagreements flagged"]
    end
    S7{{"7 · Employer reviews competency evidence<br/>opens each card · resolves each flag individually<br/>attests → completes review → decides"}}
    R["Student sees released results<br/>(own words as evidence, no overall score)"]

    S1 --> S2 --> S3 --> S4 --> S5 --> SH --> S6 --> SC --> S7 --> R
```

The double-bordered steps are human gates enforced in the database (`approve_requirement_set`, `complete_human_review`, `set_application_status`), not only in the UI.

## 3. Runtime architecture

```mermaid
flowchart LR
    subgraph Browser
      UI["React Server Components<br/>+ client islands"]
    end
    subgraph Next["Next.js 16 (apps/web)"]
      PX["proxy.ts<br/>locale routing · session refresh<br/>CSP nonce · security headers"]
      PG["app/[locale]/(app|public)<br/>pages: guardPage(role)"]
      API["app/api/v1/**/route.ts<br/>route() → Zod → authz → service"]
      SV["server/services/*<br/>domain logic"]
      PRV["server/privileged/*<br/>service-role client<br/>(asserts actor first)"]
      AIL["server/ai/*<br/>provider · prompts · validate<br/>run-operation · budget"]
    end
    DB[("Postgres<br/>RLS forced on every table<br/>SECURITY DEFINER workflow functions<br/>append-only audit")]
    AIAND["ai& API"]

    UI --> PX --> PG
    UI -- "fetch /api/v1 (same-origin, HTTP-only cookie)" --> PX --> API
    PG --> SV
    API --> SV
    SV -- "user client (RLS)" --> DB
    SV --> PRV -- "service role" --> DB
    SV --> AIL --> AIAND
    AIL --> PRV
```

Rules (enforced by ESLint and a CI script):
- Server-only code lives under `src/server`.
- The service-role client can only be imported from `src/server/privileged`, and UI code can never import privileged modules.
- Every API route calls an authorization helper (`scripts/check-api-authz.mjs`).

## 4. Request lifecycle

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant R as route() wrapper
    participant Z as Zod contract
    participant AZ as authz helper
    participant SV as service
    participant DB as Postgres (definer fn + RLS)
    B->>R: POST /api/v1/requirement-sets/{id}/approve
    R->>R: correlation id · same-origin check
    R->>Z: parseJson(ApproveSetInput)
    Z-->>R: typed input or 422 VALIDATION_FAILED
    R->>AZ: requireOrgMember()
    AZ-->>R: session + org (or 401 / 404, never leaking existence)
    R->>SV: approveRequirementSet(session, id)
    SV->>DB: rpc approve_requirement_set(id) as the user
    DB->>DB: auth.uid() member? flags decided? notes present?<br/>supersede old set · status transition · write_audit
    DB-->>SV: ok / INVALID_STATE / VALIDATION_FAILED
    SV-->>R: DTO
    R-->>B: 200 JSON + x-correlation-id (or §17.2 error envelope)
```

## 5. AI operation lifecycle

```mermaid
sequenceDiagram
    autonumber
    participant UI as Employer UI
    participant API as POST /analyses
    participant OP as ai_operations
    participant RUN as executeOperation
    participant AI as ai&
    participant MAP as deterministic mapper
    participant ST as store_analysis (atomic)
    UI->>API: Analyze requirements
    API->>OP: insert queued (one active op per subject; else 409)
    API-->>UI: 202 {operationId}
    Note over API,RUN: continues after the response (next/server after())
    RUN->>RUN: daily budget pre-check
    RUN->>AI: strict json_schema request (retry ×2 on 429/5xx)
    AI-->>RUN: JSON + usage + X-Aiand-Metrics cost
    RUN->>RUN: Zod parse → rule checks (ANL-R1..R8)
    alt hard violation
      RUN->>AI: one repair round (two for generation)
    end
    RUN->>MAP: valid output (soft rules may remain)
    MAP->>MAP: verbatim spans · detector-guaranteed flags<br/>fair-recruitment flags · neutral rationale fallback
    MAP->>ST: rows in one transaction
    ST-->>OP: succeeded (cost, latency, tokens, model, exemplar set)
    loop every 2 s (5 s after 30 s)
      UI->>OP: GET /ai-operations/{id}
    end
    OP-->>UI: succeeded → page refreshes
```

Mock and recorded outputs use the same pipeline. They are stored with `provider='mock'` or `'recorded'` and labeled in the UI; they are never shown as live. If live generation fails, the recorded fallback (§19.8) reuses the latest successful live output for an identical input, and the labeled template is the final fallback.

## 6. Evaluation pipeline

```mermaid
flowchart TB
    SUB["submit_application()<br/>consents ✓ · attempt submitted ✓ · identity snapshot<br/>→ evaluation queued"] --> RUN
    RUN["runEvaluation (after response; cron sweep resumes stragglers)"]
    RUN --> C["Choice items<br/>scored by code (§23.3)"]
    RUN --> T["Text items (concurrency 4)"]
    T --> INJ["Injection heuristics<br/>EN/JA patterns + model signal"]
    T --> PA["Pass A · rubric order"]
    PA --> PB["Pass B · reversed order, paraphrased"]
    PB --> AG["Agreement: |A−B| ≤ 1 → mean<br/>else min + scorer_disagreement flag"]
    AG --> Q["Quotes must be verbatim substrings<br/>else quote_unverified"]
    INJ --> FL
    Q --> FL["Flags per criterion<br/>possible_injection · language_policy_mismatch<br/>ai_unavailable (partial evaluation)"]
    C --> AGG
    FL --> AGG["Deterministic aggregation (§23.7)<br/>per competency: level + confidence<br/>never an overall score"]
    AGG --> STE["store_evaluation() — atomic"]
    STE --> REV["Employer review: each flagged criterion confirmed<br/>or overridden individually (no bulk path)"]
```

## 7. State machines

```mermaid
stateDiagram-v2
    direction LR
    [*] --> draft
    draft --> requirements_review: analysis stored
    requirements_review --> requirements_review: re-analysis
    requirements_review --> requirements_approved: approve_requirement_set
    requirements_approved --> assessment_draft: draft stored (AI / template)
    assessment_draft --> published: publish_assessment_version
    published --> assessment_draft: new version (old stays live)
    published --> closed: employer closes
    assessment_draft --> closed
```

```mermaid
stateDiagram-v2
    direction LR
    [*] --> draft: start_application (via share link)
    draft --> submitted: submit_application
    draft --> withdrawn
    submitted --> under_review: employer opens evidence
    under_review --> interview_invited: only after complete_human_review
    under_review --> info_requested: only after complete_human_review
    under_review --> declined: only after complete_human_review
    info_requested --> under_review
    submitted --> withdrawn
    under_review --> withdrawn
```

Transitions are checked in SQL (`opportunity_transition_allowed`, `application_transition_allowed`). Clients can only close an opportunity directly; every other transition happens inside a definer function.

## 8. Data model (core)

```mermaid
erDiagram
    organizations ||--o{ organization_members : has
    organizations ||--o{ opportunities : owns
    opportunities ||--o{ requirement_sets : "versions"
    requirement_sets ||--o{ requirements : contains
    requirement_sets ||--o{ competencies : defines
    opportunities ||--o{ assessment_versions : "versions (immutable once published)"
    assessment_versions ||--o{ assessment_sections : has
    assessment_sections ||--o{ assessment_items : has
    assessment_items ||--o| assessment_item_keys : "answer key (no student access)"
    assessment_items ||--o{ rubric_criteria : "rubric (no student access)"
    opportunities ||--o{ share_links : "hash only"
    opportunities ||--o{ applications : receives
    profiles ||--o{ applications : submits
    profiles ||--o| identity_records : "legal name verbatim"
    identity_records ||--o{ identity_representations : "approved forms"
    applications ||--o| assessment_attempts : has
    assessment_attempts ||--o{ item_responses : autosaves
    assessment_attempts ||--o{ evaluations : scored_by
    evaluations ||--o{ criterion_scores : "AI/code/override rows"
    evaluations ||--o{ competency_results : "levels per competency"
    evaluations ||--o{ competency_reviews : "human review per competency"
    ai_operations }o--|| organizations : "metadata visible to org"
    dataset_versions ||--o{ exemplars : "reviewed rows used live"
```

All 36 tables have row-level security enabled and forced. `anon` has no table access; public pages are served through an allow-listed DTO built server-side.

## 9. Security layers

```mermaid
flowchart TB
    L1["Edge: HTTPS · HSTS · CSP (nonce, strict-dynamic) · X-Frame-Options DENY · Permissions-Policy"]
    L2["Route: same-origin check on mutations · Zod contracts · rate limits (auth, AI, autosave, links)"]
    L3["Authorization helpers: requireStudent / requireOrgMember / requireAdmin (404 instead of 403 for others' data)"]
    L4["Services: state machine checks · input minimization before AI (contacts → [contact])"]
    L5["Database: RLS forced on every table · definer functions with auth.uid() checks · immutable published content · append-only audit"]
    L6["AI: untrusted data in nonce-delimited blocks · strict schemas · rule checks · no AI output executed or used for permissions"]
    L1 --> L2 --> L3 --> L4 --> L5
    L4 --> L6
```

The full control list is in [`docs/security-checklist.md`](security-checklist.md) and summarized in [`SECURITY.md`](../SECURITY.md).

## 10. Identity engine (`packages/identity-kit`)

```mermaid
flowchart LR
    IN["Legal name as typed<br/>(any script)"] --> V["validateLegalName<br/>trim White_Space only · reject control /<br/>unassigned / private-use (with position)"]
    V --> KEEP["Stored verbatim<br/>identity_records.legal_name"]
    V --> DET["deterministicRepresentations<br/>NFC · full-width · half-width · Latin (diacritics folded)"]
    K["Katakana typed by the student<br/>(hiragana converted by code)"] --> REP
    SUG["Optional AI katakana suggestions<br/>(labeled, may be wrong)"] -.-> K
    DET --> REP["Student approves forms one by one"]
    REP --> FIT["fitProfile per preset<br/>full-width katakana split · Latin capitals ≤30<br/>Shift_JIS ≤30 · Latin split required"]
    FIT --> EMPV["Employer sees legal name first,<br/>then approved forms with labels"]
```

The kit is pure TypeScript with no app dependencies. The same code validates on the server and previews instantly in the browser.

## 11. Adaption dataset pipeline and benchmark

```mermaid
flowchart LR
    SEED["Team-authored seed<br/>20 EN requirement classifications<br/>(synthetic)"] --> ADP["Adaption translate<br/>(ja, vi)"]
    ADP --> EXP["Export: 30 rows"]
    EXP --> IMP["import_adaption_export.py<br/>validate · seed provenance check<br/>link translations → originals"]
    IMP --> SPLIT["Group-level split<br/>(original + its translations together)<br/>dev 13 · eval 17"]
    SPLIT --> PUB["publish_exemplars.py → seed SQL<br/>(dev only; translations disabled<br/>until fluent review)"]
    SPLIT --> BENCH["Pre-registered benchmark<br/>B0 none · B1 team · B2 team + Adaption<br/>3 seeds · paired cluster bootstrap"]
    PUB --> LIVE["Live job analysis retrieves<br/>human-reviewed exemplars (k = 3)"]
    BENCH --> REP["docs/benchmark.md<br/>no measurable difference reported as measured"]
```

## 12. Internationalization

```mermaid
flowchart LR
    REQ["/{locale}/…"] --> RT{"route group"}
    RT -->|"employer / admin"| EJ["ja (default) · en<br/>other locales → redirect to the profile's language"]
    RT -->|"student / public"| ST["en · ja · zh · ko · vi · ne · id · my<br/>th · mn · si · bn · es · pt · fr"]
    ST --> MSG["messages/{locale}.json<br/>deep-merged over en.json (fallback)"]
    EJ --> MSG
```

Assessment content and evidence are authored in English and Japanese, per the spec contract. Other languages show the English text, while items that require Japanese stay in Japanese.

## 13. Deployment

> **Status: planned, not deployed yet.** Today meritPass runs locally with `pnpm demo:up`. The app runs on the developer's computer, Supabase runs in Docker, and ai& is called over the internet. The diagram below is the target hosting.

```mermaid
flowchart LR
    GH["GitHub<br/>main · dev"] -->|CI: lint · typecheck · unit · build · pgTAP · gitleaks| CI["GitHub Actions"]
    GH --> VC["Vercel (hnd1 Tokyo)<br/>Next.js · Cron /api/v1/cron/sweep every 5 min"]
    VC --> SB[("Supabase (Tokyo)<br/>Postgres · Auth")]
    VC --> AIA["ai& API"]
```

The cron sweep expires overdue attempts, times out stuck AI operations, resumes queued evaluations and prunes rate-limit buckets.

## 14. Repository layout

```text
apps/web/                 Next.js application
  messages/               UI strings (en, ja + 13 machine-translated student locales)
  src/app/[locale]/       (app) signed-in portals · (public) landing, auth, job page
  src/app/api/v1/         REST API (52 route files)
  src/components/         ui kit · employer · student · review · admin
  src/server/             authz · http · services · privileged · ai · demo
  tests/unit · tests/e2e  Vitest · Playwright (API + browser + axe)
packages/contracts/       Zod contracts shared by API and AI
packages/identity-kit/    Pure identity transforms and compatibility checks
supabase/migrations/      Schema, RLS, functions, workflow, demo reset, department
supabase/tests/           pgTAP (RLS matrix + full workflow)
tools/                    verify (sponsor smoke tests) · dataset · bench · i18n · demo
docs/                     Decisions, deviations, progress, benchmark, design, legal …
```
