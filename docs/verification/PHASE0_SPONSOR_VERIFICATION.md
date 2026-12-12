# Phase 0 sponsor verification report (T-0.01, T-0.02, T-0.03)

| Field | Value |
|---|---|
| Date | 2026-12-12 |
| Scope | Pre-approval sponsor verification permitted by PROJECT_SPEC.md §1.6 |
| Method | Official ai& documentation; Adaption's first-party Python SDK source (`adaption` 0.21.0, Apache-2.0, published by Adaption on PyPI) |
| Not yet done | Live API calls. No ai& or Adaption credentials were available, and this verification ran in an environment without outbound access to sponsor APIs. Run the two smoke scripts below with the team's keys to close the live part. |

## Summary (updated for spec v1.1.1)

| Task | Status | Blocking item |
|---|---|---|
| T-0.01 ai& live verification (gate A1) | **Docs verified; live check pending** | ai& key; `aiand_smoke.mjs` must exit 0 |
| T-0.02 Model selection and price table | **Procedure ready; pending** | Live model list; golden-set runs |
| T-0.03 Adaption verification (gate A2) | **V1 passed; V2–V3 pending** | Adaption key + small synthetic dataset; `adaption_smoke.py --dataset-id …` must exit 0 |
| D-07 Adaption credit budget (gate A3) | **Pending; closes only after V3** | V3 estimates + balance confirmed in the Adaption console |

### Adaption verification levels (reported separately, never merged)

| Level | Meaning | Status |
|---|---|---|
| V1 SDK verification | Pinned SDK 0.21.0 installed; spec methods present (`--offline-sdk-check`) | **Passed** (2026-12-12, offline run in an isolated environment) |
| V2 Live access | Read-only calls succeed with our key | Pending |
| V3 Credit estimates | `translate`, `localize`, `adapt` with `estimate=True` return numeric `estimated_credits_consumed` | Pending — **required for H0 and D-07** |
| V4 Paid processing | Real run on the exemplar dataset completes; output downloaded | Pending — Phase 6 (gate H4); not performed by the smoke script |

### Script behavior (v1.1.1)

| Script | Exit codes | Required checks |
|---|---|---|
| `aiand_smoke.mjs` | 0 pass · 1 required check failed · 2 no key · 3 transport error | Model list; selected model available; HTTP 200; `finish_reason` = `stop`; valid JSON; complete schema (all properties, types, enum, non-empty strings, no extra keys at any level); Japanese script in `ja`; Latin text in `en`; injected token absent from entire NFKC-normalized output; `requirement` describes the real JLPT/N2 requirement. Advisory only: correct category, usage present |
| `adaption_smoke.py` | 0 V1–V3 passed · 1 required check failed · 2 no key · 3 incomplete (V3 not run) | V1 version and methods; V2 four read calls; V3 three estimates with `estimate == true` and finite, non-negative credit values |

Tests run on 2026-12-12 without sponsor keys: `aiand_smoke.mjs --self-test` passed 11/11 validator fixtures; against a local mock server it exited 0 for a valid response, 1 for an injected response, and 3 when the server was unreachable. `adaption_smoke.py --offline-sdk-check` passed V1 and exited 3 (incomplete, as designed); without a key it exited 2.

## ai& — verified from official documentation

| Item | Finding | Spec impact |
|---|---|---|
| Base URL / auth | `https://api.aiand.com/v1` for OpenAI-style clients; Bearer key | Unchanged |
| Chat Completions parameters | Supports `temperature` (0–2), `top_p`, `max_completion_tokens` (`max_tokens` deprecated), `stop`, `response_format` (`text` / `json_object` / `json_schema`), `seed`, `tools`, `reasoning_effort` (levels per model from `/v1/models`) | Adapter uses `max_completion_tokens` and `seed` |
| Usage object | `prompt_tokens`, `completion_tokens`, `total_tokens`, optional `cached_tokens` and `reasoning_tokens` | Accounting reads these |
| Reasoning output | Reasoning models also return `message.reasoning_content` / `message.reasoning` | Parse only `message.content`; never store reasoning |
| Models API | `GET /v1/models` fields: `id`, `context_window`, `max_output_tokens`, `capabilities`, `operations`, `reasoning_efforts`, `reasoning_effort_default`, `currency` (usd/jpy), `input_per_1m`, `output_per_1m`, `cached_input_per_1m` (strings), `deprecation_date`. Unauthenticated calls list all chat models in USD; authenticated calls are scoped to the organization | Price table can be filled automatically from the API |
| Errors | OpenAI-style envelope `{error:{message,type,param,code}}`. Key codes: 400 `context_length_exceeded`; 402 `insufficient_credits` / `monthly_budget_reached` / `api_key_spend_cap_reached`; 403 `model_not_allowed_by_*`; 404 `model_not_found` / `model_deprecated`; 429 `rate_limit_exceeded`; 502 `upstream_error` / `connection_unavailable`; 504 `timeout` | Error mapping table in spec §19.7 |
| Cost headers | Opt-in with request header `X-Aiand-Metrics: true`: `X-Cost`, `X-Cost-Currency`, `X-Inference-Ms` on non-streaming responses; `X-Request-ID`, `X-Model` always | Record provider cost per call instead of estimating |
| Spend controls | Organization monthly budget and per-API-key monthly spend caps (402 when reached; reset on the 1st, JST); email alerts at configurable thresholds | Use a dedicated capped key per environment |
| Rate limits | Per organization and tier; Tier 0 (evaluation) until first payment; six buckets; `X-RateLimit-Policy` identifies the bucket | Confirm our tier with the sponsor (OQ-11) |
| Data retention | No prompt/response storage by default; request logs optional (30 days); stored data stays in Japan; ai& states it does not train on customer data | Keep request logs off |
| First-party SDK | ai& publishes its own Python and TypeScript SDKs in addition to OpenAI/Anthropic compatibility | Keep the OpenAI SDK (already decided); revisit only if a feature requires it |

## Adaption — verified from the first-party SDK source (v0.21.0)

The previous spec relied on a third-party reconstruction of SDK **0.4.0**. The current SDK is **0.21.0** and differs materially.

| Area | SDK 0.21.0 surface | Change from spec v1.0.0 |
|---|---|---|
| Client | `Adaption()`; key from `ADAPTION_API_KEY`; base URL `https://api.prod.adaptionlabs.ai` (override `ADAPTION_BASE_URL`); Bearer auth | Confirmed |
| Ingest | `datasets.create(source=…)` (file/URL/HF/Kaggle and documents: csv, json, jsonl, parquet, pdf, docx, pptx, xlsx, html, zip, txt); chunked `datasets.upload.initiate/complete` | Confirmed + document ingestion |
| Adaptation | `datasets.adapt(dataset_id, column_mapping, recipe_specification={recipes:{deduplication, prompt_rephrase, reasoning_traces}}, brand_controls, training_type, estimate, translate, localize, expand)` | **`run` is now a deprecated alias of `adapt`** |
| Translation / localization | Standalone `datasets.translate(languages=[ISO 639-1], sample_rate, estimate, idempotency_key)` and `datasets.localize(pairs=[{country, language}], sample_rate, …)` create expanded datasets | New, simpler than `language_expansion` |
| Generation | `datasets.invent(name, training_type, domains, subdomains, rows, prompt, …)`; `invent_domains()` lists accepted domains | "Invent a Dataset" confirmed |
| Expansion | `datasets.augment(...)` retrieves additional matching rows; `expand` option on `adapt` | New |
| Quality evaluation | `datasets.get_evaluation()` → grade/score before and after (0–10, A–E), percentile, improvement % | Confirmed |
| Custom rubric judging | `datasets.custom_evals.create(judge_prompt, name)` scores original vs adapted pairs with our own rubric | **New — used in the benchmark (§21.7)** |
| Retrieval index | `datasets.index(text_columns)` builds a searchable embedding index | New; not used in MVP (our retrieval stays in Postgres) |
| Export | `datasets.download(file_format=csv|json|jsonl|parquet)`; `publish` to HF/Kaggle | Confirmed |
| AutoScientist | `autoscientist.create(dataset_id, model, training_method, max_iterations, target_win_rate, …)`, `get`, `wait_for_completion`, `download` (best trained model artifact), `list_models`, `recommend_hyperparams`, `cancel` | Confirmed, programmatic |
| Inference | `chat.completions.create(...)` (OpenAI-compatible) and `models.list(type="hosted")` | Adaption exposes its own inference endpoint; whether AutoScientist outputs can be served there is **not yet confirmed** |
| Credits | Hackathon participants receive credits tied to the email Adaption's materials were sent to (per Adaption's hackathon deck) | Confirm balance before D-07 |

## Live verification procedure (run with keys)

1. `AIAND_API_KEY=… node tools/verify/aiand_smoke.mjs` → must exit 0; commit `docs/verification/aiand-smoke-*.json` (gate A1).
2. Choose models per §20.4 using `tools/bench` once fixtures exist; record in `docs/DECISIONS.md`.
3. Upload a ~20-row synthetic seed file (columns `prompt`, `completion`) in the Adaption console or via `datasets.create`.
4. `ADAPTION_API_KEY=… python tools/verify/adaption_smoke.py --dataset-id <id> --budget-credits <proposal>` → must exit 0 with V3 passed; commit the report (gate A2).
5. Confirm the credit balance in the Adaption console; record D-07 (budget ≥ scaled V3 estimate, ≤ balance) in `docs/DECISIONS.md` (gate A3).
6. V4 is evidenced later by the Phase 6 pipeline (run IDs, evaluation, download hash in `dataset_versions.external_ref`).

## Open items

OQ-10, OQ-11, OQ-12 (ai&); OQ-14 (Adaption hosted inference for trained models), OQ-15 (closed for SDK surface; reopen if live behavior differs); D-07.
