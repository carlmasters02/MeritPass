#!/usr/bin/env python3
"""Import an Adaption dataset export into the requirement-classification pipeline (§21.4–21.5, step 8 subset).

Usage:
  python -I tools/dataset/import_adaption_export.py <export.json> --seed tools/verify/seed/adaption_v3_sample.jsonl \
      --adaption-dataset-id <id> --operation translate --out tools/dataset/data/requirement_classification/v0.1

What it does (stdlib only, no network, no DB access — SEC-29):
  1. Validates every record: prompt fields parse, completion is JSON with valid enums and bilingual rationale.
  2. Confirms the English originals are exactly the team-authored seed (provenance check).
  3. Links every translated record to exactly one original (exact completion match, else role family + label
     tuple; ambiguity is an error) → `group_id`. Originals and their translations always share a group.
  4. Splits deterministically BY GROUP into dev (exemplar pool) and eval (preliminary evaluation), stratified by
     the review label, so no original/translation pair crosses the split (leakage prevention).
  5. Checks label preservation inside each group and n-gram leakage between dev and eval English text.
  6. Writes records.jsonl, split files and manifest.json (counts, SHA-256 hashes, provenance).
This is a preliminary dataset. It is NOT the §21.7 held-out set (every record here was processed by Adaption).
"""
import argparse
import hashlib
import json
import re
import sys
import unicodedata
from pathlib import Path

CATEGORIES = {"technical_skill", "communication", "language", "certification", "education", "experience", "safety",
              "regulatory", "physical", "work_condition", "other"}
CLASSIFICATIONS = {"essential", "preferred", "unclear"}
LANGS = {"original": "en", "ja": "ja", "vi": "vi"}
ROLE_FAMILIES = {"security_ops", "software_dev", "data", "customer_support", "manufacturing_qa", "hospitality", "general"}
JA = re.compile(r"[぀-ヿ一-鿿]")


def sha(s: str) -> str:
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


def fail(msg: str):
    print(f"ERROR: {msg}", file=sys.stderr)
    sys.exit(1)


def parse_prompt(prompt: str):
    """Lines are 'Label: value' (labels translated in ja/vi). Order is fixed: role family, title, duties, requirement."""
    lines = [l for l in prompt.split("\n") if l.strip()]
    if len(lines) < 5:
        raise ValueError("prompt must have 5 lines")
    vals = [re.split(r"[:：]", l, maxsplit=1)[1].strip() if re.search(r"[:：]", l) else "" for l in lines[:4]]
    return {"roleFamilyText": vals[0], "title": vals[1], "duties": vals[2], "requirement": vals[3], "instruction": lines[4].strip()}


def parse_completion(c: str):
    obj = json.loads(c)
    if set(obj) != {"category", "classification", "reviewSuggested", "rationale"}:
        raise ValueError(f"unexpected completion keys {sorted(obj)}")
    if obj["category"] not in CATEGORIES or obj["classification"] not in CLASSIFICATIONS or not isinstance(obj["reviewSuggested"], bool):
        raise ValueError("invalid enum value")
    r = obj["rationale"]
    if not isinstance(r, dict) or set(r) != {"en", "ja"} or not r["en"].strip() or not JA.search(r["ja"]):
        raise ValueError("rationale must be {en, ja} with Japanese ja text")
    return obj


def ngrams(text: str, n=8):
    toks = re.findall(r"\w+", unicodedata.normalize("NFKC", text).lower())
    return {" ".join(toks[i:i + n]) for i in range(max(0, len(toks) - n + 1))}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("export")
    ap.add_argument("--seed", required=True)
    ap.add_argument("--adaption-dataset-id", required=True)
    ap.add_argument("--operation", default="translate")
    ap.add_argument("--out", required=True)
    ap.add_argument("--eval-fraction", type=float, default=0.5)
    ap.add_argument("--split-salt", default="meritpass-rc-v0.1")
    a = ap.parse_args()

    raw_bytes = Path(a.export).read_bytes()
    data = json.loads(raw_bytes)
    seed = [json.loads(l) for l in Path(a.seed).read_text(encoding="utf-8").splitlines() if l.strip()]
    seed_by_prompt = {s["prompt"]: s for s in seed}

    records = []
    for i, r in enumerate(data):
        if set(r) != {"prompt", "completion", "target_language", "target_language_code"}:
            fail(f"record {i}: unexpected keys {sorted(r)}")
        lang = LANGS.get(r["target_language_code"])
        if not lang:
            fail(f"record {i}: unsupported language {r['target_language_code']}")
        try:
            p = parse_prompt(r["prompt"])
            c = parse_completion(r["completion"])
        except (ValueError, json.JSONDecodeError, KeyError, IndexError) as e:
            fail(f"record {i}: {e}")
        rec = {"exportIndex": i, "lang": lang, "prompt": r["prompt"], "completion": r["completion"], **p,
               "label": {k: c[k] for k in ("category", "classification", "reviewSuggested")}, "rationale": c["rationale"]}
        if lang == "en":
            s = seed_by_prompt.get(r["prompt"])
            if not s or s["completion"] != r["completion"]:
                fail(f"record {i}: English original is not identical to the team-authored seed")
            if s["role_family"] not in ROLE_FAMILIES:
                fail(f"record {i}: unknown role family")
            rec["roleFamily"] = s["role_family"]
            rec["source"] = "team_authored"
        else:
            rec["source"] = f"adaption_{a.operation}"
        records.append(rec)

    originals = [r for r in records if r["lang"] == "en"]
    if len({r["prompt"] for r in records}) != len(records):
        fail("duplicate prompts")
    for o in originals:
        o["groupId"] = "g_" + sha(o["prompt"])[:12]

    # Link translations to originals.
    for t in (r for r in records if r["lang"] != "en"):
        exact = [o for o in originals if o["completion"] == t["completion"]]
        if len(exact) == 1:
            match, how = exact[0], "exact_completion"
        else:
            cand = [o for o in originals if o["label"] == t["label"]
                    and (o["roleFamily"] in t["roleFamilyText"] or o["roleFamily"].replace("_", " ") in t["roleFamilyText"])]
            if len(cand) != 1:
                # role family label itself may be translated; fall back to label tuple + duty/requirement digits & latin tokens
                latin = set(re.findall(r"[A-Za-z]{3,}|\d+", t["duties"] + " " + t["requirement"]))
                scored = sorted(((len(latin & set(re.findall(r"[A-Za-z]{3,}|\d+", o["duties"] + " " + o["requirement"]))), o)
                                 for o in originals if o["label"] == t["label"]), key=lambda x: -x[0])
                if not scored or (len(scored) > 1 and scored[0][0] == scored[1][0]):
                    fail(f"record {t['exportIndex']}: cannot link translation to a unique original")
                cand = [scored[0][1]]
            match, how = cand[0], "role_family_and_labels"
        t["groupId"], t["parentExportIndex"], t["linkMethod"], t["roleFamily"] = match["groupId"], match["exportIndex"], how, match["roleFamily"]
        if t["label"] != match["label"]:
            fail(f"record {t['exportIndex']}: label not preserved across translation")

    for r in records:
        r["id"] = "rc_" + sha(r["prompt"])[:12]
        r["contentHash"] = sha(r["prompt"] + "\n" + r["completion"])

    # Deterministic, group-level, label-stratified split.
    groups = sorted({r["groupId"] for r in records})
    by_label = {}
    for g in groups:
        o = next(r for r in originals if r["groupId"] == g)
        by_label.setdefault(o["label"]["reviewSuggested"], []).append(g)
    eval_groups = set()
    for lab, gs in sorted(by_label.items()):
        gs = sorted(gs, key=lambda g: sha(a.split_salt + g))
        # translated groups are split evenly too, so both splits contain multilingual groups
        multi = [g for g in gs if any(r["groupId"] == g and r["lang"] != "en" for r in records)]
        single = [g for g in gs if g not in multi]
        for part in (multi, single):
            eval_groups.update(part[: round(len(part) * a.eval_fraction)])
    for r in records:
        r["split"] = "eval" if r["groupId"] in eval_groups else "dev"

    # Leakage check: no group spans splits; English 8-gram overlap between splits reported.
    for g in groups:
        if len({r["split"] for r in records if r["groupId"] == g}) != 1:
            fail(f"group {g} spans splits")
    dev_ngr = set().union(*(ngrams(r["duties"] + " " + r["requirement"]) for r in records if r["split"] == "dev" and r["lang"] == "en"))
    overlaps = []
    for r in (x for x in records if x["split"] == "eval" and x["lang"] == "en"):
        ng = ngrams(r["duties"] + " " + r["requirement"])
        if ng:
            overlaps.append(len(ng & dev_ngr) / len(ng))

    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    keep = ["id", "groupId", "split", "lang", "source", "roleFamily", "title", "duties", "requirement", "label", "rationale",
            "prompt", "completion", "contentHash", "exportIndex", "parentExportIndex", "linkMethod"]
    rows = [{k: r[k] for k in keep if k in r} for r in sorted(records, key=lambda r: (r["groupId"], r["lang"]))]
    def write(name, rs):
        text = "".join(json.dumps(x, ensure_ascii=False, sort_keys=True) + "\n" for x in rs)
        (out / name).write_text(text, encoding="utf-8")
        return sha(text)
    hashes = {"records.jsonl": write("records.jsonl", rows),
              "dev.jsonl": write("dev.jsonl", [r for r in rows if r["split"] == "dev"]),
              "eval.jsonl": write("eval.jsonl", [r for r in rows if r["split"] == "eval"])}
    def counts(rs):
        c = {}
        for r in rs:
            c[r["lang"]] = c.get(r["lang"], 0) + 1
        return {"records": len(rs), "groups": len({r["groupId"] for r in rs}), "byLang": c,
                "reviewSuggestedTrue": sum(r["label"]["reviewSuggested"] for r in rs)}
    manifest = {
        "name": "requirement_classification", "version": "0.1.0", "status": "preliminary",
        "purpose": "Exemplar pool (dev) and preliminary evaluation (eval) for requirement classification. Not the §21.7 held-out set.",
        "source": "mixed", "humanReview": {"structural": "founder, 2026-12-12 (valid JSON, no duplicate prompts, labels preserved)",
                                            "fluentReview": {"ja": "pending", "vi": "pending"}},
        "provenance": {"teamSeed": str(Path(a.seed)), "teamSeedSha256": sha(Path(a.seed).read_text(encoding="utf-8")),
                       "adaption": {"datasetId": a.adaption_dataset_id, "operation": a.operation, "languages": ["ja", "vi"],
                                    "exportSha256": hashlib.sha256(raw_bytes).hexdigest()}},
        "split": {"method": "group-level (original + its translations), stratified by reviewSuggested, salted SHA-256 order",
                  "salt": a.split_salt, "evalFraction": a.eval_fraction},
        "counts": {"all": counts(rows), "dev": counts([r for r in rows if r["split"] == "dev"]), "eval": counts([r for r in rows if r["split"] == "eval"])},
        "leakage": {"groupsSpanningSplits": 0, "maxEnglish8gramOverlapEvalVsDev": round(max(overlaps or [0]), 3),
                    "threshold": 0.3, "note": "Records share a fixed prompt template; the overlap metric uses duties + requirement only."},
        "linking": {r["exportIndex"]: {"parent": r.get("parentExportIndex"), "method": r.get("linkMethod")} for r in records if r["lang"] != "en"},
        "files": hashes,
    }
    (out / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: manifest[k] for k in ("counts", "leakage")}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
