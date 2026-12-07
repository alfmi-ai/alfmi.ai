#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

: "${AURORA_IPFS_API_BASE:=https://chat-api.alfmir.net}"
: "${AURORA_IPNS_KEY_NAME:=aurora-chat}"
: "${AURORA_EXPECTED_IPNS_ID:=k2k4r8nnce27y2pt1hbau0qs0guydof2n0iavnr25ytfkt0np6mkrt1e}"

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
  echo "Install Kubo/IPFS, add ipfs to PATH, set IPFS_BIN, or set IPFS_HOME to the directory containing kubo/ipfs." >&2
  exit 127
fi

key_lines="$($ipfs_bin key list -l)"
key_id="$(printf '%s\n' "$key_lines" | awk -v name="$AURORA_IPNS_KEY_NAME" '$2 == name { print $1; exit }')"

if [ -z "$key_id" ]; then
  echo "ERROR: IPNS key '$AURORA_IPNS_KEY_NAME' was not found in this IPFS repo." >&2
  echo "Available keys:" >&2
  printf '%s\n' "$key_lines" >&2
  echo "Import or select the key that owns /ipns/$AURORA_EXPECTED_IPNS_ID before updating production." >&2
  exit 1
fi

if [ -n "$AURORA_EXPECTED_IPNS_ID" ] && [ "$key_id" != "$AURORA_EXPECTED_IPNS_ID" ]; then
  echo "ERROR: IPNS key '$AURORA_IPNS_KEY_NAME' resolves to '$key_id', not expected '$AURORA_EXPECTED_IPNS_ID'." >&2
  echo "Refusing to publish so the production /ipns/$AURORA_EXPECTED_IPNS_ID target is not accidentally changed to the wrong key." >&2
  exit 1
fi

echo "Exporting Aurora IPFS frontend with AURORA_IPFS_API_BASE=$AURORA_IPFS_API_BASE"
AURORA_IPFS_API_BASE="$AURORA_IPFS_API_BASE" npm run export:ipfs

CID="$($ipfs_bin add -Qr --cid-version=1 dist-ipfs | tail -n1)"
echo "Pinned CID: $CID"
$ipfs_bin pin add "$CID"

echo "Publishing /ipfs/$CID to /ipns/$key_id using key '$AURORA_IPNS_KEY_NAME'"
$ipfs_bin name publish --key="$AURORA_IPNS_KEY_NAME" "/ipfs/$CID"

echo
echo "Updated IPFS CID: $CID"
echo "IPNS ID: $key_id"
echo "Local gateway: http://127.0.0.1:8080/ipns/$key_id/"
echo "Public gateway: https://ipfs.io/ipns/$key_id/"
