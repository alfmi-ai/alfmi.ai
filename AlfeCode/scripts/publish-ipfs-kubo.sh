#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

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
  exit 127
fi

npm run export:ipfs
npm run init:ipfs:kubo
CID="$("$ipfs_bin" add -Qr --cid-version=1 dist-ipfs | tail -n1)"
echo "$CID" > dist-ipfs.cid
echo "CID: $CID"
echo "Gateway:"
echo "https://${CID}.ipfs.dweb.link"
echo
echo "DNSLink TXT:"
echo "_dnslink.code.alfmi.ai TXT dnslink=/ipfs/${CID}"
