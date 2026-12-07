#!/usr/bin/env bash
set -euo pipefail

# ===========================
# PINNED CIDS YOU WANT TO KEEP
# ===========================
# Override these with environment variables, or pass the Aurora CID as the first
# argument when you run the script.
KEEP_LOCHNER="${KEEP_LOCHNER:-bafybeihyloksxq5uoo7btuy47x62acpmybcrvrirpyztxazpf743e57lmu}" #k2k4r8jw4dtnalpkgklrqeflhsgderg6a8wn5lix7bww1yjemm0rx7ye
KEEP_AURORA="${KEEP_AURORA:-${1:-QmVLFwunk89HgSjgNTJCYzeZKgqWH1nwywvrLwbPRHdZTY}}" #k2k4r8nnce27y2pt1hbau0qs0guydof2n0iavnr25ytfkt0np6mkrt1e

if [[ -z "$KEEP_AURORA" || "$KEEP_AURORA" == "<YOUR_AURORA_CID>" ]]; then
    echo "Usage: $0 <YOUR_AURORA_CID>"
    echo "Or set KEEP_AURORA=<YOUR_AURORA_CID> before running this script."
    exit 1
fi

echo "🧹 IPFS Pin Cleanup Script"
echo "=========================="
echo ""
echo "Trusted CIDs (will NOT be removed):"
echo "  ✓ $KEEP_LOCHNER"
echo "  ✓ $KEEP_AURORA"
echo ""
read -r -p "Continue with removing all other recursive pins? [y/N] " CONFIRM_CLEANUP
if [[ ! "$CONFIRM_CLEANUP" =~ ^[Yy]$ ]]; then
    echo "Aborting IPFS pin cleanup."
    exit 0
fi
echo ""

# Get list of all current recursive pins.
CURRENT_PINS=$(ipfs pin ls --type=recursive | awk '{print $1}')

REMOVED_COUNT=0

for pin in $CURRENT_PINS; do
    if [[ "$pin" != "$KEEP_LOCHNER" && "$pin" != "$KEEP_AURORA" ]]; then
        echo "➖ Removing untrusted pin: $pin"
        ipfs pin rm "$pin"
        REMOVED_COUNT=$((REMOVED_COUNT + 1))
    fi
done

echo ""
echo "✅ Removed $REMOVED_COUNT pins."
echo ""
echo "Remaining pinned content:"
ipfs pin ls --type=recursive
echo ""
echo "Cleaning up disk space..."
ipfs repo gc --stream-errors 2>&1 | tail -5
echo ""
echo "New repo size:"
ipfs repo stat --human
