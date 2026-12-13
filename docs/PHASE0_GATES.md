# Phase 0 runbook: final-approval gates A1–A4

Spec: PROJECT_SPEC.md v1.1.1 (frozen 2026-12-12). Run these steps on your own machine: the keys stay local.
Requirements for these verification scripts: Node.js 20+, Python 3.9+, the repo checked out (or the v1.1.1 zip unpacked). Running the app itself needs Node.js 24 exactly; see the README's Quick start.

## A1 — ai& live verification (~5 min)

1. In the ai& console: create an API key for **verification only**; set a small monthly spend cap on it (e.g. the minimum the console allows). Keep **Request logs off** (Settings → Data & privacy).
2. Run:
   ```bash
   AIAND_API_KEY=sk-... node tools/verify/aiand_smoke.mjs
   echo "exit code: $?"
   ```
3. Pass = exit code **0**. The report is written to `docs/verification/aiand-smoke-<timestamp>.json`.
4. Send the lead: the exit code and the report file (it contains no key). If it fails, send it anyway; the failing check names the fix.

Exit codes: 1 = a required check failed · 2 = key not set · 3 = network error.

## A2 — Adaption verification to V3 (~15 min; spends no credits)

1. Sign in at adaptionlabs.ai with the email your hackathon credits are tied to; create an API key (starts `pt_live_`).
2. Upload `tools/verify/seed/adaption_v3_sample.jsonl` (20 synthetic rows; columns `prompt`, `completion`, `role_family`) as a new dataset in the console. Copy its **dataset ID**.
3. Run:
   ```bash
   python -m venv .venv && source .venv/bin/activate
   pip install "adaption==0.21.0"
   ADAPTION_API_KEY=pt_live_... python tools/verify/adaption_smoke.py --dataset-id <DATASET_ID>
   echo "exit code: $?"
   ```
4. Pass = exit code **0** and the output line `==> V3: passed`. The report lists `estimated_credits_consumed` per operation and the total.
5. Send the lead: the exit code, the report file, and the **credit balance shown in the Adaption console**.

Exit codes: 1 = a required check failed · 2 = key not set · 3 = incomplete (no `--dataset-id`).

## A3 — D-07 Adaption credit budget

The lead scales the V3 sample estimate to the planned pipeline (§21.4–§21.5) and proposes a budget. You confirm it. The rule:
budget ≥ (sample estimate ÷ 20 rows × planned rows) and budget ≤ confirmed console balance.
If the balance is too low, the pipeline is trimmed (fewer translated rows), not the benchmark arms.

## A4 — D-12 schedule and team

Provide: (1) the Day 2 prototype presentation date and time; (2) the dates you can build before it; (3) team members and which lane each takes (FE, BE, AI, ID/QA, DATA; one person can take two); (4) the GitHub repository to use. The lead maps build days to dates (standard 10-day or compressed 5-day plan, §2A.6) and records D-12.

## A5 — Final approval

When A1–A4 are recorded in `docs/DECISIONS.md`, the lead asks for your explicit approval. After you approve, the header status changes to `Approved` and HCT implementation starts at gate H0.
