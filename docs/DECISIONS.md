# Decision log

Format: `D-YYYYMMDD-n: decision — context — consequences`. Spec decisions D-01..D-12 are in PROJECT_SPEC.md §39.1.

## Records

- **D-20261212-1: Specification frozen at v1.1.1.** — Passed final independent review; direction, architecture, governance, security, sponsor strategy, HCT and commercial framework accepted. — No further revision cycles. Defects found during development are fixed directly when critical; non-blocking improvements go to `docs/BACKLOG.md`. Spec text changes only when a contract must change (§1.4), as a small PR.
- **D-20261212-2: Live sponsor checks run on the team's machines.** — The planning environment cannot reach `api.aiand.com` or `api.prod.adaptionlabs.ai`. — Keys never leave team machines; reports (no secrets) are committed under `docs/verification/`.
- **D-20261212-3: Limited exception to the §1.6 approval gate — sponsor-independent implementation may start before A2–A5 close.** — Founder authorization (explicit, 2026-12-12) while Adaption verification is pending. — Permitted now: project initialization, architecture skeleton (§14–§15), database schema and RLS (§16), authentication and authorization (§18), security controls (§26), and other work that does not depend on the Adaption dataset. The ai& adapter may be built (A1 passed). Not permitted until approval: treating Adaption as verified (V3/V4 stay open until evidenced), any additional paid Adaption operation without founder approval, the detailed frontend visual design (founder UI reference pending; build only functional, token-based scaffolding). Spec header stays "Provisionally approved" until A5.
- **D-20261212-4: Local key file is `.env` (gitignored, mode 600).** — Founder placed keys there. — `tools/verify/run_live.sh` loads it, refuses to run if it is not gitignored, and never prints keys.
- **D-20261212-5: Adaption founder-run operation logged.** — Founder uploaded the 20-row synthetic seed and launched a `translate` job (ja, vi; sample_rate 0.25), quoted at 1 credit, before V3 was run. Starting balance 1,250 credits. — Counts toward the D-07 budget; it is a founder-approved paid operation, not V4 evidence (V4 is the exemplar dataset run, §21.5).
- **D-20261212-6 (spec D-12): Hackathon schedule, plan and lanes.** — Founder, 2026-12-12: build tonight (12 Dec) and most of 13 Dec, under 24 h; Day 2 presentation on 13 Dec (time TBC); founder is primary developer, teammates take minor fixes, testing and support; repo `carlmasters02/MeritPass`, work on branch `dev`, no merge to `main` without founder approval. — Fewer than 5 build days, so per §2A.6 cut levels **C1 and C2 are pre-applied** and H4 uses C4 minimum sizes. Because differentiator 1 (§6.3) depends on it, live assessment generation and the AI katakana suggestion are re-added after H1 if time allows; the seeded template (labelled "Template") and manual katakana with deterministic conversion remain the fallbacks. Timeline: 12 Dec evening = H0 remainder (Docker, Adaption V3) + H1 thin slice backend; 13 Dec morning = H1 E2E, H2 live AI, H3 identity and review; 13 Dec midday = frontend to founder's UI reference; 13 Dec afternoon = H4 minimum, H5 hardening, feature freeze, rehearsals. The founder is notified before detailed frontend design starts.
- **D-20261212-7: Adaption dataset integrated as preliminary exemplar/benchmark data.** — Founder-supplied export of Adaption `translate` (dataset id in `.env`; 30 rows = 20 team-authored EN seeds + 5 JA + 5 VI). — Imported by `tools/dataset/import_adaption_export.py` (validation, seed provenance check, translation→original linking, group-level split). Benchmark `rc-2026-12-12-a` (docs/benchmark.md): **no measurable difference** between B0, B1 and B2 (all CIs include 0; B1 = B2 exactly); no accuracy or fairness improvement is claimed. Live config: exemplars enabled with **human-reviewed rows only** (= team-authored, arm B1) because translations still await fluent review. No paid Adaption job launched.

## Final-approval gates (§1.6)

| Gate | Status | Evidence | Recorded |
|---|---|---|---|
| A1 ai& live verification | **Passed** | `docs/verification/aiand-smoke-2026-12-12T07-17-49-782Z.json`, exit 0; 11/11 required + 2/2 advisory checks; model `google/gemma-4-31b-it`, latency 1.3 s, cost USD 0.0000699 | 2026-12-12 |
| A2 Adaption V3 | Open (V1 passed 2026-12-12) | `docs/verification/adaption-smoke-*.json`, exit 0 | — |
| A3 D-07 credit budget | Open (blocked on A2) | Budget: — · V3 sample estimate: — · Console balance: 1,250 credits before processing (founder-reported 2026-12-12); 1 credit quoted for founder's translate job | — |
| A4 D-12 schedule and team | **Passed** | D-20261212-6: Day 2 = 13 Dec 2026 (time TBC) · Plan: compressed, <24 h, C1–C2 pre-applied · Lanes: founder primary dev; teammates fixes/testing/support · Repo: `carlmasters02/MeritPass` branch `dev` | 2026-12-12 |
| A5 Founder final approval | Open | Explicit approval message; header set to `Approved` | — |

## Model choices (T-0.02)

| Operation | Model ID | Reason | Recorded |
|---|---|---|---|
| Analysis | `google/gemma-4-31b-it` (provisional) | Passed A1 strict-schema + injection checks; USD 0.20/0.50 per 1M tokens; 262k context; not scheduled for deprecation. Final choice after golden-set runs (§20.4) | 2026-12-12 |
| Generation | — | — | — |
| Evaluation | — | — | — |
| Katakana suggestion | — | — | — |
