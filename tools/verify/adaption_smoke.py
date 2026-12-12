"""MeritPass — Phase 0 task T-0.03 (Adaption verification). Spec: PROJECT_SPEC.md §21.11.

Verification levels (each level requires the previous one):
  V1  SDK verification      Installed SDK is the pinned version and exposes the methods the spec uses. Offline.
  V2  Live access           Read-only API calls succeed with our key.
  V3  Credit estimates      translate / localize / adapt requests with estimate=True succeed and return
                            numeric credit estimates for a small synthetic dataset. Spends no credits.
                            REQUIRED to close gate H0 and decision D-07.
  V4  Paid processing       A real dataset run completes and its output is downloaded. NOT performed by this
                            script (it spends credits); evidenced by the Phase 6 pipeline (§21.5, gate H4).

Usage:
    pip install "adaption==0.21.0"
    python tools/verify/adaption_smoke.py --offline-sdk-check                      # V1 only
    ADAPTION_API_KEY=pt_live_... python tools/verify/adaption_smoke.py \
        --dataset-id <small synthetic dataset id> [--budget-credits N]             # V1–V3

Exit codes: 0 = V1–V3 passed; 1 = a required check failed; 2 = configuration error;
            3 = incomplete (V3 not run because --dataset-id was not given).
Writes docs/verification/adaption-smoke-<timestamp>.json. Only synthetic data may be sent to Adaption.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import math
import os
import pathlib
import sys

PINNED_SDK = "0.21.0"
REQUIRED_METHODS = {
    "datasets": ["create", "adapt", "translate", "localize", "get_status", "get_evaluation", "download"],
    "datasets.custom_evals": ["create", "get"],
    "autoscientist": ["create", "get", "download", "list_models"],
    "models": ["list"],
}

try:
    import adaption
    from adaption import Adaption
except ImportError:
    sys.exit("Install the SDK first: pip install 'adaption==0.21.0'")


def dump(obj):
    if hasattr(obj, "model_dump"):
        return obj.model_dump(mode="json")
    if isinstance(obj, (list, tuple)):
        return [dump(o) for o in obj]
    return obj


class Run:
    def __init__(self):
        self.report = {"startedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
                       "sdkVersion": adaption.__version__, "levels": {}, "checks": []}

    def check(self, level, name, fn, validate=None):
        try:
            result = fn()
            ok, detail = (validate(result) if validate else (True, None))
            self.report["checks"].append({"level": level, "name": name, "ok": ok, "detail": detail, "result": dump(result)})
        except Exception as exc:
            ok = False
            self.report["checks"].append({"level": level, "name": name, "ok": False, "error": f"{type(exc).__name__}: {exc}"})
        print(f"{'PASS' if ok else 'FAIL'}  [{level}] {name}")
        return ok

    def level(self, level, status):
        self.report["levels"][level] = status
        print(f"==> {level}: {status}")

    def write(self, result, code):
        self.report["result"] = result
        self.report["finishedAt"] = dt.datetime.now(dt.timezone.utc).isoformat()
        out = pathlib.Path("docs/verification")
        out.mkdir(parents=True, exist_ok=True)
        path = out / f"adaption-smoke-{self.report['startedAt'].replace(':', '-').replace('.', '-')}.json"
        path.write_text(json.dumps(self.report, indent=2, ensure_ascii=False, default=str))
        print(f"Result: {result}. Report: {path}")
        return code


def valid_estimate(resp):
    credits = getattr(resp, "estimated_credits_consumed", None)
    ok = bool(getattr(resp, "estimate", False)) and isinstance(credits, (int, float)) and math.isfinite(credits) and credits >= 0
    return ok, {"estimate_flag": getattr(resp, "estimate", None), "estimated_credits_consumed": credits}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--offline-sdk-check", action="store_true")
    ap.add_argument("--dataset-id")
    ap.add_argument("--budget-credits", type=float, help="Proposed D-07 budget; compared with the total estimate")
    ap.add_argument("--prompt-column", default="prompt", help="Source column holding the prompt (Adaption outputs use original_prompt)")
    ap.add_argument("--completion-column", default="completion", help="Source column holding the completion")
    args = ap.parse_args()
    run = Run()

    # V1 — SDK verification (offline)
    v1 = run.check("V1", f"installed SDK is pinned version {PINNED_SDK}", lambda: adaption.__version__,
                   lambda v: (v == PINNED_SDK, v))
    offline_client = Adaption(api_key="offline-check", base_url="http://127.0.0.1:9")  # constructing makes no request
    for path, methods in REQUIRED_METHODS.items():
        target = offline_client
        for part in path.split("."):
            target = getattr(target, part)
        missing = [m for m in methods if not callable(getattr(target, m, None))]
        v1 &= run.check("V1", f"{path} exposes {', '.join(methods)}", lambda m=missing: m, lambda m: (not m, {"missing": m}))
    run.level("V1", "passed" if v1 else "failed")
    if not v1:
        return run.write("FAILED at V1", 1)
    if args.offline_sdk_check:
        run.level("V2", "not_run"); run.level("V3", "not_run"); run.level("V4", "out_of_scope")
        return run.write("V1 PASSED (offline only)", 3)

    if not os.environ.get("ADAPTION_API_KEY"):
        print("Set ADAPTION_API_KEY")
        return run.write("CONFIG ERROR", 2)
    client = Adaption()

    # V2 — live access (read-only)
    v2 = all([
        run.check("V2", "models.list", lambda: client.models.list()),
        run.check("V2", "autoscientist.list_models", lambda: client.autoscientist.list_models()),
        run.check("V2", "datasets.invent_domains", lambda: client.datasets.invent_domains()),
        run.check("V2", "datasets.list", lambda: client.datasets.list(limit=5)),
    ])
    run.check("V2", "(advisory) models.list type=hosted", lambda: client.models.list(type="hosted"))
    run.report["checks"][-1]["required"] = False
    run.level("V2", "passed" if v2 else "failed")
    if not v2:
        return run.write("FAILED at V2", 1)

    # V3 — credit estimates (no credits spent)
    if not args.dataset_id:
        run.level("V3", "not_run"); run.level("V4", "out_of_scope")
        print("V3 requires --dataset-id of a small synthetic dataset. H0 and D-07 stay open.")
        return run.write("INCOMPLETE (V3 not run)", 3)
    ds = args.dataset_id
    estimates = {}

    def est(name, fn):
        holder = {}
        def call():
            holder["r"] = fn(); return holder["r"]
        ok = run.check("V3", name, call, valid_estimate)
        if ok:
            estimates[name] = holder["r"].estimated_credits_consumed
        return ok

    v3 = all([
        run.check("V3", "datasets.get_status", lambda: client.datasets.get_status(ds)),
        est("translate estimate (ja, vi; sample_rate 0.25)",
            lambda: client.datasets.translate(ds, languages=["ja", "vi"], sample_rate=0.25, estimate=True)),
        est("localize estimate (JP/ja; sample_rate 0.25)",
            lambda: client.datasets.localize(ds, pairs=[{"country": "JP", "language": "ja"}], sample_rate=0.25, estimate=True)),
        est("adapt estimate (dedup + rephrase)",
            lambda: client.datasets.adapt(ds, estimate=True, column_mapping={"prompt": args.prompt_column, "completion": args.completion_column},
                                          recipe_specification={"recipes": {"deduplication": True, "prompt_rephrase": True,
                                                                            "reasoning_traces": False}})),
    ])
    total = sum(estimates.values())
    run.report["creditEstimates"] = {"perOperation": estimates, "totalForSampleDataset": total,
                                     "proposedBudget": args.budget_credits,
                                     "withinBudget": (total <= args.budget_credits) if args.budget_credits is not None else None,
                                     "note": "Estimates are for the sample dataset; scale by row count for the full pipeline."}
    print(f"Total estimated credits (sample dataset): {total}")
    run.level("V3", "passed" if v3 else "failed")
    run.level("V4", "out_of_scope (evidenced by the Phase 6 pipeline)")
    return run.write("V1–V3 PASSED" if v3 else "FAILED at V3", 0 if v3 else 1)


if __name__ == "__main__":
    raise SystemExit(main())
