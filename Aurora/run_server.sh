#!/bin/bash
set -euo pipefail

# Non-root friendly defaults, mirroring AlfeCode behavior.
if [ "$(id -u)" -ne 0 ]; then
  export AURORA_PORT="${AURORA_PORT:-8443}"
  export PORT="${PORT:-$AURORA_PORT}"
  export AURORA_HTTP_REDIRECT_PORT="${AURORA_HTTP_REDIRECT_PORT:-8080}"
  # Public-facing HTTPS port can remain 443 when fronted by a reverse proxy/LB.
  export HTTPS_PUBLIC_PORT="${HTTPS_PUBLIC_PORT:-443}"

  if [ "${AURORA_PORT}" -lt 1024 ]; then
    echo "[WARN] AURORA_PORT=${AURORA_PORT} requires root. Falling back to 8443 for non-root execution."
    export AURORA_PORT=8443
    export PORT=8443
  fi

  if [ "${AURORA_HTTP_REDIRECT_PORT}" -lt 1024 ]; then
    echo "[WARN] AURORA_HTTP_REDIRECT_PORT=${AURORA_HTTP_REDIRECT_PORT} requires root. Falling back to 8080 for non-root execution."
    export AURORA_HTTP_REDIRECT_PORT=8080
  fi

fi

node src/server.js "$@"
