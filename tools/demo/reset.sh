#!/usr/bin/env bash
# Demo reset (FR-ADM-02) against a running app: uses the server-to-server bearer secret from the gitignored .env.
# Usage: tools/demo/reset.sh [base_url]   (default APP_BASE_URL). Prints the seed summary (no secrets).
set -euo pipefail
cd "$(dirname "$0")/../.."
git check-ignore -q .env || { echo "refusing: .env is not gitignored" >&2; exit 1; }
set -a; . ./.env; set +a
BASE="${1:-$APP_BASE_URL}"
curl -sS -X POST "$BASE/api/v1/admin/demo/reset" -H "Authorization: Bearer $CRON_SECRET" -H "Origin: $BASE" \
  -H 'Content-Type: application/json' --data '{"confirm":"RESET DEMO"}'
echo
