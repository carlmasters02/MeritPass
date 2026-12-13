# Translation verification (machine, independent model)

**Run:** 2026-12-13 (JST), at the founder's request. **Status:** machine verification only. This is **not** native review: every file keeps `_meta.reviewed: false`, and the results are recorded in each file under `_meta.machineVerified`.

## Method

`tools/i18n/run.sh verify [locale …]` (`tools/i18n/verify.mjs`):

1. **Independent reviewer.** The reviewer is `deepseek-ai/deepseek-v4-pro-0813` on ai&. The strings were translated by a different model family (`google/gemma-4-31b-it`), and Japanese was written by the team.
2. **Review.** For every string, the reviewer back-translates the target into English, compares the meaning with the English source, and returns one of three verdicts:
   - `ok`;
   - `minor`: meaning preserved, wording awkward;
   - `major`: meaning changed, information missing or added, wrong language, or a broken placeholder.
   For `minor` and `major` it also proposes a correction.
3. **Deterministic checks.** Every correction must pass three checks:
   - the ICU message syntax parses;
   - the placeholders match the English source;
   - the protected terms (meritPass, ai&, JLPT, RESET DEMO) are kept.
   A **Unicode script check** also marks as `major` any string that contains letters from a script foreign to its language (and absent from the English source), whatever the reviewer said.
4. **Re-check.** Each correction is reviewed again. If the re-check rates it `major` and the original was also `major`, the key is removed, so the UI shows English rather than a doubtful string.
5. **Pinned keys.** Keys a person has decided on are listed in `tools/i18n/pinned.json`. The verifier reports them but never changes them.

## Results

**Pass 1 (all 14 languages).** Raw output: `tools/i18n/results/verify-2026-12-12T19-pass1.json` (the file name is in UTC).

| Locale | Checked | ok | minor | major | Corrected | Removed → English |
|---|---|---|---|---|---|---|
| ja (team-written, all screens) | 690 (+40 not reviewed: the batch failed after retries) | 684 | 1 | 5 | 6 | 0 |
| zh | 280 | 280 | 0 | 0 | 0 | 0 |
| ko | 280 | 280 | 0 | 0 | 0 | 0 |
| vi | 280 | 279 | 1 | 0 | 1 | 0 |
| ne | 280 | 276 | 1 | 3 | 4 | 0 |
| id | 280 | 276 | 4 | 0 | 4 | 0 |
| my | 280 | 261 | 17 | 2 | 19 | 0 |
| th | 279 | 276 | 2 | 1 | 2 | 1 |
| mn | 280 | 252 | 6 | 22 | 28 | 0 |
| si | 280 | 264 | 11 | 5 | 16 | 0 |
| bn | 280 | 280 | 0 | 0 | 0 | 0 |
| es | 280 | 277 | 2 | 1 | 3 | 0 |
| pt | 280 | 279 | 1 | 0 | 1 | 0 |
| fr | 280 | 280 | 0 | 0 | 0 | 0 |
| **Total** | **4,329** | **4,244** | **46** | **39** | **84** | **1** |

**Pass 2 (ja and ne, after the script check was added).** Raw output: `tools/i18n/results/verify-2026-12-12T19-23-10-476Z.json`.

| Locale | Checked | ok | minor | major | Corrected | Removed → English | Notes |
|---|---|---|---|---|---|---|---|
| ja | 730 (all) | 728 | 0 | 2 | 1 | 0 | One major was a pinned key (below) |
| ne | 280 | 276 | 1 | 3 | 3 | 1 | The script check caught Gujarati letters in "Preferred name", which the reviewer had rated `ok` |

**Final state:**
- 0 strings contain foreign-script letters, across all 14 languages.
- 2 keys fall back to English: th `student.id.explain.ascii_folded` and ne `student.id.preferred`.

**Later namespace runs.** New strings are translated and verified per namespace (`I18N_NS=<ns>`), leaving earlier corrections untouched:
- `transition` and `langMenu` (2026-12-13): corrections in ko, pt (transition) and bn (langMenu).
- `legal` (2026-12-14, policy links, sign-up notice, machine-translation notice): 18 strings × 14 languages, all `ok` except 1 minor in mn and 2 minor in bn, which were corrected; 0 removed. The `<terms>` and `<privacy>` link tags are now checked like placeholders. Raw output: `tools/i18n/results/verify-2026-12-13T23-32-45-388Z.json`. The policy documents themselves exist in English and Japanese only; other languages show the English text with a note.

**Cost:** 243,632 input and 246,523 output tokens. At the listed price of USD 1.00 / 2.50 per million tokens, that is about **USD 0.86**. This figure is estimated from token counts.

## What it found

- **Mongolian had real corruption.**
  - 14 strings wrote "employer" with a Chinese character inside a Cyrillic word (`аж雇гч`).
  - Other strings had stray Korean (`없습니다`), Japanese (`そのまま`), Tamil and Myanmar letters, plus several invented words.
  All of these were corrected and re-checked.
- **Meaning changes.**
  - The Sinhala landing headline said "not who you are" instead of "not where you are from".
  - The Sinhala limits "≤ 30" had become "less than 30".
  - Nepali used बचत ("savings", as in money) for "Save".
  - Spanish added "automatically" to "Your progress is saved".
- **Japanese.**
  - Three plural messages gained an explicit `one` branch. This has no effect in Japanese, which only uses the `other` form, but it is harmless.
  - Two admin column labels were corrected: 種別 → ソース for "Source", and 処理 → タスク for "Task".
  - One title was made a full sentence.

## Human decisions (pinned)

| Locale | Key | Decision |
|---|---|---|
| ja | `player.shows` | Kept 確認する能力 ("the ability being checked"). In both passes the reviewer replaced it with 表示 ("display"), which misreads "Shows" in this label: the label names the competency an item assesses. |

## Limitations

- **A machine reviewer is not a native speaker.**
  - High `ok` rates (zh, ko, bn and fr at 100%) may reflect reviewer leniency as much as quality.
  - The reviewer missed the Gujarati letters until the deterministic check flagged them.
- **The reviewer is not fully consistent.** In pass 2 it changed its own pass-1 Nepali correction for "Save" (सुरक्षित → सेव). Both forms are in common use.
- **Native review is still required.** Production use of the 13 additional languages should still wait for native review, and the Japanese UI still needs a fluent read-through (T-7.06). The verification narrows that work to the flagged keys listed in the result files.
