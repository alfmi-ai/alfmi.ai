#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"

# Keep the frontend and backend on one local origin. This path neither starts
# an IPFS daemon nor exports/publishes an IPFS bundle.
export DEFAULT_TO_AWS_RDS=false
export SHOPIFY_INTEGRATION_ENABLED="${SHOPIFY_INTEGRATION_ENABLED:-false}"
export AURORA_SERVE_ROOT_FRONTEND=true
export AURORA_PORT="${AURORA_PORT:-3000}"
export PORT="${PORT:-$AURORA_PORT}"
export SQLITE_DB_PATH="${SQLITE_DB_PATH:-$PWD/data/aurora-local.sqlite}"

mkdir -p "$(dirname "$SQLITE_DB_PATH")"

echo "Starting Aurora locally at http://localhost:${AURORA_PORT}"
echo "Using SQLite database: ${SQLITE_DB_PATH}"
exec node src/server.js "$@"
