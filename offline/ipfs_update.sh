#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
: "${ALFMIR_SPLASH_IPNS_KEY_NAME:=alfmir-splash}"
: "${ALFMIR_SPLASH_EXPECTED_IPNS_ID:=k2k4r8ozhic6sufyu19143d9m1qnoo8w8xsilwxkxtv140v7itflz2nd}"

if [ -z "${IPFS_PATH:-}" ] && [ -n "${IPFS_HOME:-}" ]; then export IPFS_PATH="$IPFS_HOME/repo"; fi
if [ -n "${IPFS_BIN:-}" ]; then
  ipfs_bin="$IPFS_BIN"
elif [ -n "${IPFS_HOME:-}" ] && [ -x "$IPFS_HOME/kubo/ipfs" ]; then
  ipfs_bin="$IPFS_HOME/kubo/ipfs"
elif command -v ipfs >/dev/null 2>&1; then
  ipfs_bin="$(command -v ipfs)"
else
  echo "ERROR: Kubo/IPFS was not found. Set IPFS_BIN, IPFS_HOME, or PATH." >&2
  exit 127
fi

key_id="$("$ipfs_bin" key list -l | awk -v name="$ALFMIR_SPLASH_IPNS_KEY_NAME" '$2 == name { print $1; exit }')"
if [ -z "$key_id" ]; then
  echo "ERROR: IPNS key '$ALFMIR_SPLASH_IPNS_KEY_NAME' was not found." >&2
  exit 1
fi
if [ "$key_id" != "$ALFMIR_SPLASH_EXPECTED_IPNS_ID" ]; then
  echo "ERROR: Key resolves to '$key_id', expected '$ALFMIR_SPLASH_EXPECTED_IPNS_ID'. Refusing to publish." >&2
  exit 1
fi

npm run ipfs:prepare
CID="$("$ipfs_bin" add -Qr --cid-version=1 dist-ipfs | tail -n1)"
printf '%s\n' "$CID" > dist-ipfs.cid
"$ipfs_bin" pin add "$CID"
"$ipfs_bin" name publish --key="$ALFMIR_SPLASH_IPNS_KEY_NAME" "/ipfs/$CID"
echo "Updated CID: $CID"
echo "IPNS ID: $key_id"
echo "Public gateway: https://ipfs.io/ipns/$key_id/"
