#!/usr/bin/env bash
# Runs the pre-registered requirement-classification benchmark with keys from the gitignored .env (never printed).
set -euo pipefail
cd "$(dirname "$0")/../.."
git check-ignore -q .env || { echo "refusing: .env is not gitignored" >&2; exit 1; }
set -a; . ./.env; set +a
exec node tools/bench/requirement_classification.mjs "$@"
