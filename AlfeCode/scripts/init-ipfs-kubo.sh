#!/usr/bin/env bash
set -euo pipefail

# Initialize the local Kubo/IPFS repo used by the publish scripts.
#
# Defaults:
# - If IPFS_PATH is already set, use it exactly.
# - Else if IPFS_HOME is set, use "$IPFS_HOME/repo" so the repo/cache can live
#   beside a locally extracted Kubo binary on a larger disk.
# - Else let Kubo use its normal default: "$HOME/.ipfs".
#
# Binary selection:
# - If IPFS_BIN is set, use it exactly.
# - Else if IPFS_HOME/kubo/ipfs exists, use that extracted Kubo binary.
# - Else if ipfs is already on PATH, use that.

if [ -z "${IPFS_PATH:-}" ] && [ -n "${IPFS_HOME:-}" ]; then
  export IPFS_PATH="$IPFS_HOME/repo"
fi

if [ -n "${IPFS_BIN:-}" ]; then
  ipfs_bin="$IPFS_BIN"
elif [ -n "${IPFS_HOME:-}" ] && [ -x "$IPFS_HOME/kubo/ipfs" ]; then
  ipfs_bin="$IPFS_HOME/kubo/ipfs"
elif command -v ipfs >/dev/null 2>&1; then
  ipfs_bin="$(command -v ipfs)"
else
  echo "ERROR: ipfs was not found." >&2
  echo "Either add Kubo to PATH, set IPFS_BIN, or set IPFS_HOME to the directory containing kubo/ipfs." >&2
  echo "Examples:" >&2
  echo '  export IPFS_HOME="$HOME/ipfs"' >&2
  echo '  export IPFS_PATH="$IPFS_HOME/repo"' >&2
  echo '  export PATH="$IPFS_HOME/kubo:$PATH"' >&2
  echo '  # or: export IPFS_BIN="$IPFS_HOME/kubo/ipfs"' >&2
  exit 127
fi

repo_path="${IPFS_PATH:-$HOME/.ipfs}"
mkdir -p "$repo_path"

if [ -f "$repo_path/config" ]; then
  echo "IPFS repo already initialized at: $repo_path"
  exit 0
fi

echo "Initializing IPFS repo at: $repo_path"
"$ipfs_bin" init
