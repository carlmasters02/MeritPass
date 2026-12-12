# MeritPass specification change log

## v1.1.1 — 2026-12-12 (independent-review revisions)

Status unchanged: **provisionally approved**. Final approval now requires gates A1–A5 (§1.6).

| # | Review item | Change | Where |
|---|---|---|---|
| 1 | ai& smoke test | Nonzero exit on any failed required check (1), missing key (2), transport error (3); complete schema validation against the exact schema sent; injection resistance is required (token absent + real requirement quoted); `--self-test` mode | `tools/verify/aiand_smoke.mjs`, §20.9 |
| 2 | Adaption verification | Levels V1 SDK, V2 live access, V3 credit estimates, V4 paid processing, reported separately; V3 required to close H0 and D-07; script exits 3 if V3 not run | `tools/verify/adaption_smoke.py`, §21.11, §2A.3, D-07 |
| 3 | Human review | Per-competency review after a server-recorded evidence view; flagged criteria resolved one at a time with reason codes; no bulk confirmation; attestation; new tables `review_evidence_views`, `competency_reviews`; APIs 53–56 | FR-REV-08, FR-REV-10, US-E-09, §11.5, §16.4, §16.7, §17.3 |
| 4 | QWK reference | Two independent raters; disagreements adjudicated to a single integer; inter-rater QWK reported; no averaged references | §21.4, §21.7, TST-BENCH-02 |
| 5 | Fairness | Objective (language-independent scoring) separated from operational, sample-limited acceptance thresholds | §25.6 |
| 6 | CLAUDE.md vs §1.6 | Both list the same two permitted pre-approval activities: sponsor verification and the founder-owned commercial workstream | `CLAUDE.md`, §1.6 |
| 7 | Schedule and cuts | Build-day schedule anchored to the Day 2 prototype (standard 10-day and compressed 5-day plans); cumulative cut levels C1–C5 with triggers; protected requirements S-1 security, S-2 accessibility, S-3 sponsor integration, S-4 human review, S-5 data/identity, S-6 honesty | §2A.6, §2A.7, §31.4 |
| OQ-50 | Deloitte guidance | B2B2C SaaS; per-opportunity alternative; workshop formulas authoritative (sales, break-even customers, LTV, LTV:CAC ≥ 3:1); required downside at half the paying customers; paying customer vs beneficiary; growth levers; flywheel with first push = Day 2 prototype; no network-effect or candidate-data claims; no invented figures; no billing | §28.1, §28.2, §28.4.2–§28.4.7 |

Also: final-approval gates A1–A5 (§1.6); T-0.01, T-0.03 and T-5.08 task text; risks R-23, R-24 added, R-22 closed; D-12 now covers build-day mapping; demo step 9 updated.

Unaffected sections were not rewritten.

## v1.1.0 — 2026-12-12

Hackathon-Critical Track; D-01–D-11 adopted (D-05 changed); Phase 0 documentation/SDK verification; three-arm benchmark; fairness equivalence suite; regulatory-uncertainty wording; commercial workstream separated.

## v1.0.0 — 2026-12-12

Initial specification.
