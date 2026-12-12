# Benchmark — requirement classification (preliminary)

**Benchmark id:** `rc-2026-12-12-a` · **Run:** 2026-12-12 · **Status:** preliminary. This is not the §21.7 held-out benchmark: every record in this dataset passed through Adaption, and the eval split is small.

## What was measured

Whether Adaption-translated exemplars (B2) change ai& requirement classification compared with no exemplars (B0) and team-authored exemplars of the same size (B1). Each output is a single requirement classified against listed duties as `category`, `classification` and `reviewSuggested`, with an EN/JA rationale.

| | |
|---|---|
| Model | `google/gemma-4-31b-it` via ai& (live), temperature 0.2, strict JSON schema |
| Seeds | 1, 2, 3 |
| k | 3 exemplars in B1 and B2 (same k), 0 in B0 |
| Exemplar selection | Same role family, then same language, then the rest of the pool; deterministic tie-break (pre-registered in `tools/bench/config.json`) |
| Dataset | `tools/dataset/data/requirement_classification/v0.1`. The manifest records the SHA-256 hashes, the Adaption dataset id, and that the operation was `translate` (ja, vi) |
| Split | Split by group, so each original and its translations stay together, and stratified by `reviewSuggested`. No group spans the splits; the maximum English 8-gram overlap between eval and dev is 0.0 |
| Dev (exemplar pool) | 13 records in 9 groups: 9 EN, 2 JA, 2 VI. B1 uses only the 9 EN records |
| Eval | 17 records in 11 groups: 11 EN, 3 JA, 3 VI. 8 records have `reviewSuggested = true` |
| Calls | 153 (17 × 3 arms × 3 seeds); all 153 were schema-valid |
| Raw outputs | `tools/bench/results/rc-2026-12-12-a/raw.jsonl`, summary in `summary.json` |

## Results (mean over 3 seeds)

| Metric | B0 | B1 | B2 | B2−B0 [95% CI] | B2−B1 [95% CI] | n |
|---|---|---|---|---|---|---|
| **reviewSuggested F1 (primary)** | 0.978 | 1.000 | 1.000 | +0.022 [0.000, +0.200] | 0.000 [0.000, 0.000] | 17 records / 11 groups |
| Classification accuracy | 0.922 | 0.941 | 0.941 | +0.020 [0.000, +0.067] | 0.000 [0.000, 0.000] | 17 / 11 |
| Category accuracy | 0.824 | 0.863 | 0.863 | +0.039 [−0.053, +0.158] | 0.000 [−0.053, +0.053] | 17 / 11 |
| reviewSuggested accuracy | 0.980 | 1.000 | 1.000 | — | — | 17 / 11 |
| reviewSuggested accuracy, EN / JA / VI | 0.97 / 1.00 / 1.00 | 1.00 / 1.00 / 1.00 | 1.00 / 1.00 / 1.00 | — | — | 11 / 3 / 3 |
| Cross-language consistency (eval groups with translations) | 1.00 | 1.00 | 1.00 | — | — | 3 groups |
| First-attempt schema validity | 1.00 | 1.00 | 1.00 | — | — | 51 calls per arm |
| Latency p50 / p95 (ms) | 1535 / 2654 | 1548 / 2150 | 1521 / 2149 | — | — | 51 per arm |

The confidence intervals are 95% paired cluster bootstrap intervals over eval groups (2,000 resamples). B1−B0 matches B2−B0 on every row.

**Cost:** 121,145 input and 13,142 output tokens, which is **about USD 0.031** at the configured price table. This figure is estimated from token usage. Provider-reported cost was not captured in this run because the benchmark did not request the `X-Aiand-Metrics` header; the script now does.

## Interpretation (decision rule, §21.7)

- **B2 vs B0, and B2 vs B1:** No measurable difference at this sample size. Every confidence interval includes zero, and B2 and B1 tie exactly.
- **What B2 changed:** B2 used Adaption-translated exemplars in 27 of 51 calls. Its predictions differed from B1 in only 2 calls: one corrected a category, the other introduced a `language` → `certification` category error on a Vietnamese item. The totals are therefore identical.
- **Ceiling effect:** The baseline already reaches F1 0.978 on this task. These short, single-requirement cases are too easy to show an exemplar effect, so a larger and harder held-out set is needed.
- **Main remaining errors:** Most are category confusions between `communication` and `language`, plus one `preferred` versus `essential` case. These look like label-definition ambiguity in the seed rather than a model failure, and are worth clarifying in the labeling guide.
- **Permitted claims:** None of "Adaption improved accuracy", "improved fairness" or "B1 beats B0". The accurate statement is: *on a 17-item preliminary eval set, adding Adaption-translated exemplars produced no measurable change. All arms classified the review flag correctly in Japanese and Vietnamese, and translated variants of the same requirement received consistent review flags.*

## How Adaption is presented (founder decision D-20261212-8)

Adaption's role in MeritPass is **multilingual dataset expansion, localization and evaluation coverage**, not a claimed accuracy gain:
- **Expansion:** Adaption translated the team-authored requirement-classification seed into Japanese and Vietnamese (10 new rows, labels preserved).
- **Coverage:** the translations let us test the same requirements in three languages. That is how this benchmark shows consistent review flags across EN, JA and VI.
- **Reporting:** the complete results above stay published unchanged, including the null result. No arm is described as better unless its confidence interval excludes zero.

## Limitations

- **Sample size:** n = 17 records in 11 groups. Only 3 eval groups have translations, so the confidence intervals are wide.
- **Not the §21.7 held-out set:** All data passed through Adaption. The proper held-out set still has to be authored separately (20 or more job descriptions, double-labeled) and never sent to Adaption.
- **Translation quality:** The Japanese and Vietnamese translations have only had a structural review (founder, 2026-12-12), not a fluency review.
- **Scope of the task:** This measures single-requirement classification, not full job-description analysis (requirement extraction recall and duty linking are not measured here).
- **Fairness:** Only cross-language consistency of the review flag is measured. The §25.6 fairness suite has not been run yet.
