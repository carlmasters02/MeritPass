#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
git check-ignore -q .env || { echo "refusing: .env is not gitignored" >&2; exit 1; }
export AIAND_API_KEY="$(grep '^AIAND_API_KEY=' .env | cut -d= -f2-)"
export AI_MODEL_ANALYSIS="$(grep '^AI_MODEL_ANALYSIS=' .env | cut -d= -f2-)"
exec node tools/i18n/translate.mjs "$@"
