# CLAUDE.md — MeritPass

Start with [AGENTS.md](AGENTS.md): the shared onboarding guide for every coding agent and teammate (reading order, rules, repo map, commands, definition of done). The rules below still apply.

The authoritative specification is `PROJECT_SPEC.md` (v1.1.1). Do not duplicate it here.
Status: provisionally approved. Do NOT start application implementation until the spec header
says "Approved" (final-approval gates A1–A5, §1.6). Until then, only two kinds of work are permitted:
  1. Phase 0 sponsor verification (T-0.01..T-0.03), incl. running tools/verify/* scripts.
  2. The founder-owned commercial workstream (§28.4): no application code; agents help only
     when a founder asks.
  3. EXCEPTION D-20261212-3 (docs/DECISIONS.md): sponsor-independent implementation (init, architecture,
     schema/RLS, auth, security, ai& adapter) is authorized. Adaption stays unverified until V3/V4 evidence;
     no paid Adaption operation without founder approval; no detailed visual design until the founder's
     UI reference arrives.

## Before any task
1. Read PROJECT_SPEC.md §1 (governance), §2A (Hackathon-Critical Track, incl. §2A.6 schedule and
   §2A.7 cuts and protected requirements S-1..S-6), §7 (scope), §30 (phases).
2. Open docs/PROGRESS.md: find the current HCT gate (H0–H5) and your task ID.
3. Read only the spec sections your task touches (use the table of contents).

## Priorities
- HCT tasks come first (§2A.4). P0 items outside HCT are "P0-deferred" until gate H3.
- Never build P1/P2, [FUTURE] items or §7.4 non-goals (no marketplace, no ATS, no automated
  hiring decisions) without a recorded founder decision.

## Rules
- Architecture §14: server-only code under src/server; service-role client only in src/server/privileged.
- Every API route: Zod parse → authz helper → service. Contracts live in packages/contracts.
- AI output is untrusted: validate (Zod + rule checks) before any write. AI never decides hiring outcomes.
- Students see evaluation results only after the employer completes human review: per-competency review,
  individually resolved flags and attestation (FR-REV-08, FR-REV-10, FR-RES-01). Never add bulk confirmation.
- Never cut a protected requirement (S-1..S-6, §2A.7); apply the next cut level at a missed gate instead.
- Never alter a legal name. Identity transforms are deterministic code in packages/identity-kit.
- Never present mock or recorded AI output as live. Label it.
- Never claim regulatory exemption in any text (§27.1 claims rule).
- Benchmark (§21.7) and fairness suite (§25.6) results are reported as measured, including null or negative results.
- No real personal data anywhere; only synthetic data goes to Adaption. No secrets in code or logs.
- UI strings go in messages/{en,ja}.json. Use design tokens, not raw colors.
- The commercial model (§28.4) is a separate founder-owned workstream: do not edit it unless a founder
  asks; never invent validated figures; never implement billing.

## When done
- Tests: unit + relevant pgTAP/E2E pass locally (`pnpm test`, `pnpm test:db`, `pnpm test:e2e`).
- Tick the task in docs/PROGRESS.md with requirement IDs and "HCT" or "P0-deferred".
- Record deviations in docs/DEVIATIONS.md; if a contract/spec must change, edit PROJECT_SPEC.md in the same PR (§1.4).

## Commands
pnpm demo:up (start everything + login test) | pnpm demo:check | pnpm demo:down
pnpm dev | pnpm test | pnpm test:db | pnpm test:e2e | pnpm db:reset | pnpm lint | pnpm typecheck
node tools/verify/aiand_smoke.mjs [--self-test]            # Phase 0; exit 0 required (gate A1)
python tools/verify/adaption_smoke.py --dataset-id <id>    # Phase 0; V3 + exit 0 required (gate A2)
tools/verify/run_live.sh [aiand|adaption|all]              # runs both with keys from gitignored .env
