# Security policy

meritPass handles information about people applying for jobs. We treat every report seriously and fix confirmed issues ahead of feature work.

## Reporting a vulnerability

- **Do not** open a public issue for a security problem.
- Use GitHub's **private vulnerability reporting** on this repository (Security → Report a vulnerability). If that is not available to you, ask a maintainer for a private channel in an issue that contains no details.
- Please include the affected route or component, steps to reproduce, and the impact you observed. Use only your own test accounts and synthetic data.
- We aim to acknowledge reports within 3 business days and to share a remediation plan within 10.
- The app publishes the same contact at `/.well-known/security.txt` (RFC 9116).

Good-faith research that avoids privacy violations, data destruction and service disruption is welcome. Do not access data that is not yours, and stop and report as soon as you reach someone else's data.

## Supported versions

| Version | Supported |
|---|---|
| `main` (hackathon MVP) | ✅ |
| older commits | ❌ |

## How meritPass is protected

| Area | Controls |
|---|---|
| **Authorization** | Every API route parses input with a Zod contract and calls an authorization helper first; CI fails if a route does not (`scripts/check-api-authz.mjs`). Requests for other people's resources return 404, not 403, so existence is not revealed. |
| **Database** | Row-level security is enabled **and forced** on every table; `anon` has no table access. State changes run in `SECURITY DEFINER` functions that check `auth.uid()`, the state machine and business rules, then write an append-only audit event. Published assessments and approved requirement sets are immutable (triggers). |
| **Service role** | The service-role client can only be imported from `src/server/privileged`; every privileged function re-checks the actor. UI code cannot import privileged modules (ESLint). |
| **Sessions and CSRF** | HTTP-only Supabase cookies set by server routes; same-origin check on every mutation; JSON-only bodies. |
| **Headers** | CSP with a per-request nonce and `strict-dynamic`, HSTS, `nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`, restrictive `Permissions-Policy`. |
| **Abuse limits** | Rate limits on sign-in and sign-up, AI operations, autosave, share-link creation and public job pages. One active AI operation per subject. Daily AI budget. |
| **AI safety** | Invisible characters that can smuggle hidden instructions are removed from answers before any model sees them, and flagged. Untrusted text (job descriptions, candidate answers, names) is sent inside nonce-delimited blocks with tag escaping. Answers are scored by two models from different families; each can flag an injection attempt, and a red-team corpus runs in the unit tests (see docs/AI.md). Outputs must pass strict JSON schemas and deterministic rule checks before anything is stored. AI output is never executed, never used as SQL or URLs, and never used to grant permissions. Contact details are removed before text leaves our servers. |
| **Candidate data** | Answer keys and rubrics have no student-readable policy. Results are visible to the student only after the employer completes human review. Candidate text is rendered as text, never as HTML. |
| **Secrets** | Keys live only in a gitignored `.env` (mode 600) or deployment secrets; gitleaks runs in CI; logs are redacted (keys, emails, names, answers). |
| **Dependencies** | Exact version pins, lockfile, `pnpm audit` in CI, Dependabot. |

The control-by-control status is tracked in [`docs/security-checklist.md`](docs/security-checklist.md). Verification:
- `pnpm test:db` runs the pgTAP RLS matrix and workflow deny cases (90 assertions).
- The Playwright suite checks portal separation and that results stay hidden before the human review.

## Data handling commitments

- Only synthetic data is used in development, tests, demos and anything sent to Adaption.
- Special care-required personal information (race, creed, medical history and similar) is not collected.
- AI never decides hiring outcomes. Employers review the evidence and make every decision.
