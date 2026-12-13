"""MeritPass — Adaption V4 (paid processing) on the synthetic exemplar dataset. Spec: PROJECT_SPEC.md §21.5, §21.11.

V4 means: a real run on the exemplar dataset completes and its output is downloaded. The run ID, status,
evaluation and download hash are recorded (here in docs/verification/adaption-v4-<timestamp>.json; the
dataset_versions.external_ref row is written by publish_exemplars.py when the output is imported).

Budget guard (decision D-07, approved at 50 credits on 2026-12-13): the script first requests an estimate and
refuses to start if the estimate exceeds the budget minus credits already spent. It spends credits only after
that check passes. Only synthetic data may be sent to Adaption.

Usage (keys from the gitignored .env, never printed):
    set -a; . ./.env; set +a
    .venv/bin/python -I tools/dataset/adaption_v4.py --dataset-id "$ADAPTION_DATASET_ID" \
        --budget-credits 50 --spent-credits 1

Resume (no new run, no credits): poll and download a run that was started earlier, e.g. after a timeout:
    .venv/bin/python -I tools/dataset/adaption_v4.py --resume-dataset-id <output dataset id from the run> \
        --dataset-id "$ADAPTION_DATASET_ID" --budget-credits 50 --spent-credits 2

Exit codes: 0 = V4 passed (run succeeded and output downloaded); 1 = run failed; 2 = configuration error;
            4 = refused by the budget guard (nothing spent).
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import pathlib
import sys
import time

try:
    import adaption
    from adaption import Adaption
except ImportError:
    sys.exit("Install the SDK first: pip install 'adaption==0.21.0'")

ROOT = pathlib.Path(__file__).resolve().parents[2]
RECIPES = {"recipes": {"deduplication": True, "prompt_rephrase": True, "reasoning_traces": False}}
LABEL_KEYS = {"category", "classification", "reviewSuggested", "rationale"}
# Closed label sets, mirrored from packages/contracts/src/enums.ts (ReqCategory, ReqClassification).
CATEGORIES = {"technical_skill", "communication", "language", "certification", "education", "experience", "safety",
              "regulatory", "physical", "work_condition", "other"}
CLASSIFICATIONS = {"essential", "preferred", "unclear"}
LABEL_FIELDS = ("category", "classification", "reviewSuggested")


def dump(obj):
    return obj.model_dump(mode="json") if hasattr(obj, "model_dump") else obj


def parse_label(text):
    """Strict parse: plain JSON object only (no code fences, no arrays). Returns the dict or None."""
    try:
        obj = json.loads(text) if isinstance(text, str) else text
    except (TypeError, ValueError):
        return None
    return obj if isinstance(obj, dict) else None


def label_valid(text) -> bool:
    """A completion is a valid label only if it is a plain JSON object with the label keys AND its category and
    classification are in the closed sets of the requirement_classification schema."""
    obj = parse_label(text)
    return (obj is not None and LABEL_KEYS <= set(obj) and isinstance(obj.get("reviewSuggested"), bool)
            and obj.get("category") in CATEGORIES and obj.get("classification") in CLASSIFICATIONS)


def label_audit(rows, comp_key) -> dict:
    """Counts reported as measured: how many outputs parse, use the schema's label sets, and keep the original label."""
    parsed = in_schema = unchanged = 0
    for r in rows:
        e = parse_label(r.get(comp_key))
        if e is None:
            continue
        parsed += 1
        if label_valid(r.get(comp_key)):
            in_schema += 1
            o = parse_label(r.get("original_completion")) or {}
            unchanged += all(o.get(k) == e.get(k) for k in LABEL_FIELDS)
    return {"rows": len(rows), "parsesAsPlainJsonObject": parsed, "labelsInSchema": in_schema,
            "labelsUnchangedFromOriginal": unchanged}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dataset-id", required=True)
    ap.add_argument("--budget-credits", type=float, required=True)
    ap.add_argument("--spent-credits", type=float, default=0.0, help="Credits already spent against the budget")
    ap.add_argument("--prompt-column", default="original_prompt")
    ap.add_argument("--completion-column", default="original_completion")
    ap.add_argument("--poll-seconds", type=int, default=20)
    ap.add_argument("--max-wait-minutes", type=int, default=45)
    ap.add_argument("--resume-dataset-id", help="Output dataset of an already-started run: poll and download only (spends nothing)")
    args = ap.parse_args()
    if not os.environ.get("ADAPTION_API_KEY"):
        print("Set ADAPTION_API_KEY")
        return 2

    started = dt.datetime.now(dt.timezone.utc)
    stamp = started.isoformat().replace(":", "-")
    report: dict = {"startedAt": started.isoformat(), "sdkVersion": adaption.__version__, "datasetId": args.dataset_id,
                    "recipes": RECIPES, "trainingType": "instruction_dataset",
                    "columnMapping": {"prompt": args.prompt_column, "completion": args.completion_column},
                    "budget": {"approvedCredits": args.budget_credits, "spentBefore": args.spent_credits}}
    out = ROOT / "docs" / "verification" / f"adaption-v4-{stamp}.json"

    def finish(result: str, code: int) -> int:
        report["result"], report["exitCode"] = result, code
        report["finishedAt"] = dt.datetime.now(dt.timezone.utc).isoformat()
        out.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
        print(f"{result} (exit {code}); report: {out.relative_to(ROOT)}")
        return code

    client = Adaption()
    mapping = {"prompt": args.prompt_column, "completion": args.completion_column}
    idem = hashlib.sha256(json.dumps([args.dataset_id, mapping, RECIPES], sort_keys=True).encode()).hexdigest()[:32]
    report["idempotencyKey"] = idem

    if args.resume_dataset_id:
        report["resumed"] = True
        target = args.resume_dataset_id
    else:
        target = None
    # 1. Estimate and budget guard (spends nothing)
    est = None if target else client.datasets.adapt(args.dataset_id, estimate=True, column_mapping=mapping,
                                recipe_specification=RECIPES, training_type="instruction_dataset")
    if est is not None:
        credits = est.estimated_credits_consumed
        remaining = args.budget_credits - args.spent_credits
        report["estimate"] = dump(est)
        report["budget"].update({"remainingBefore": remaining, "estimate": credits})
        print(f"Estimate: {credits} credits, ~{est.estimated_minutes} min; remaining budget {remaining}", flush=True)
        if not isinstance(credits, (int, float)) or credits > remaining:
            return finish("REFUSED by budget guard (nothing spent)", 4)

        # 2. Paid run. The run writes to its own output dataset (run.dataset_id), which is what we poll and download.
        run = client.datasets.adapt(args.dataset_id, column_mapping=mapping, recipe_specification=RECIPES,
                                    training_type="instruction_dataset", job_specification={"idempotency_key": idem})
        report["run"] = dump(run)
        target = run.dataset_id or args.dataset_id
        print(f"Run started: {run.run_id} -> dataset {target}", flush=True)
    report["outputDatasetId"] = target

    # 3. Poll
    deadline = time.monotonic() + args.max_wait_minutes * 60
    history = []
    while True:
        st = client.datasets.get_status(target)
        history.append({"at": dt.datetime.now(dt.timezone.utc).isoformat(), "status": st.status,
                        "progress": dump(st.progress)})
        print(f"  status={st.status} progress={dump(st.progress)}", flush=True)
        if st.status in ("succeeded", "ready", "failed", "cancelled", "canceled"):
            break
        if time.monotonic() > deadline:
            report["statusHistory"] = history
            return finish("TIMEOUT waiting for run (run may still complete; re-download later)", 1)
        time.sleep(args.poll_seconds)
    report["statusHistory"] = history
    report["finalStatus"] = dump(st)

    # 4. Evaluation (advisory)
    try:
        report["evaluation"] = dump(client.datasets.get_evaluation(target))
    except Exception as e:  # noqa: BLE001 — evaluation is advisory; record the error
        report["evaluation"] = {"error": f"{type(e).__name__}: {e}"[:500]}

    # 5. Download (works for failed runs too: partial rows)
    resp = client.datasets.download(target, file_format="jsonl")
    data = resp.read()
    dest = ROOT / "tools" / "dataset" / "raw" / f"adaption_adapt_export_{started.date().isoformat()}.jsonl"
    dest.write_bytes(data)
    rows = [json.loads(l) for l in data.decode("utf-8").splitlines() if l.strip()]
    comp_key = next((k for k in ("enhanced_completion", "completion", "original_completion") if rows and k in rows[0]), None)
    report["download"] = {"path": str(dest.relative_to(ROOT)), "sha256": hashlib.sha256(data).hexdigest(),
                          "bytes": len(data), "rows": len(rows), "columns": sorted(rows[0].keys()) if rows else [],
                          "completionColumnChecked": comp_key,
                          "labelValidRows": sum(label_valid(r.get(comp_key)) for r in rows) if comp_key else None,
                          "labelAudit": label_audit(rows, comp_key) if comp_key else None}
    ok = st.status in ("succeeded", "ready") and len(rows) > 0
    report["v4"] = "passed" if ok else "failed"
    return finish("V4 PASSED" if ok else f"V4 FAILED (status {st.status})", 0 if ok else 1)


if __name__ == "__main__":
    raise SystemExit(main())
