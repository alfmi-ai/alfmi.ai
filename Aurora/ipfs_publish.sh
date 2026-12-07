#!/bin/bash
AURORA_IPFS_API_BASE=https://chat-api.alfmir.net npm run export:ipfs

# Add to IPFS
CID=$(ipfs add -r dist-ipfs/ | tail -1 | awk '{print $2}')
echo "Aurora CID: $CID"

# Pin it
ipfs pin add "$CID"

# Generate/Reuse IPNS key (we can reuse the same one or create new)
ipfs key gen --type=rsa --size=2048 aurora-chat

# Publish
ipfs name publish --key=aurora-chat /ipfs/$CID
