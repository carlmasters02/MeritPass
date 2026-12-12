#!/usr/bin/env bash
# Runs the Phase 0 live checks with keys from .env (gitignored). Never echoes keys.
# Usage: tools/verify/run_live.sh [aiand|adaption|all]
set -uo pipefail
cd "$(dirname "$0")/../.."
[ -f .env ] || { echo "Missing .env"; exit 2; }
git check-ignore -q .env || { echo "Refusing: .env is not gitignored"; exit 2; }
set -a; . ./.env; set +a
target="${1:-all}"; rc=0
if [[ "$target" == aiand || "$target" == all ]]; then
  echo "== A1: ai& smoke =="; node tools/verify/aiand_smoke.mjs; a=$?; echo "aiand exit code: $a"; (( a )) && rc=$a
fi
if [[ "$target" == adaption || "$target" == all ]]; then
  echo "== A2: Adaption smoke =="
  args=(); [ -n "${ADAPTION_DATASET_ID:-}" ] && args=(--dataset-id "$ADAPTION_DATASET_ID")
  [ -n "${ADAPTION_BUDGET_CREDITS:-}" ] && args+=(--budget-credits "$ADAPTION_BUDGET_CREDITS")
  [ -n "${ADAPTION_PROMPT_COLUMN:-}" ] && args+=(--prompt-column "$ADAPTION_PROMPT_COLUMN")
  [ -n "${ADAPTION_COMPLETION_COLUMN:-}" ] && args+=(--completion-column "$ADAPTION_COMPLETION_COLUMN")
  .venv/bin/python tools/verify/adaption_smoke.py "${args[@]}"; b=$?; echo "adaption exit code: $b"; (( b )) && rc=$b
fi
exit $rc
