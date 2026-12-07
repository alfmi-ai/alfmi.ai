#!/usr/bin/env bash
# Run Aurora locally in a detached screen session.
#
# Install:
#   cp aurora-screen.sh ~/.local/bin/
#   chmod +x ~/.local/bin/aurora-screen.sh
#   edit AURORA_DIR below
#
#   screen -r aurora         attach
#   Ctrl-a d                 detach

set -u

AURORA_DIR="/media/syl/512gb ext41/git/alfmir.ai_v4_squash_1026/Aurora"
SESSION_NAME="aurora"
AURORA_PORT="${AURORA_PORT:-${PORT:-3000}}"
WAIT_SECONDS="15"
STATE_DIR="${XDG_STATE_HOME:-$HOME/.local/state}/aurora"
LOG_FILE="$STATE_DIR/aurora.log"
LOG_MAX_BYTES="5242880"

log() { printf '%s [aurora] %s\n' "$(date '+%F %T')" "$*" >&2; }
die() { log "error: $*"; exit 1; }

command -v screen >/dev/null 2>&1 || die "screen is not installed (sudo apt install screen)"

if screen -ls 2>/dev/null | grep -qE "[0-9]+\.${SESSION_NAME}[[:space:]]"; then
  log "session '$SESSION_NAME' already exists, nothing to do"
  exit 0
fi

# Autostart does not read your shell profile: add the usual paths and nvm.
export PATH="$HOME/.local/bin:/usr/local/bin:/usr/bin:/bin${PATH:+:$PATH}"
if [ -s "$HOME/.nvm/nvm.sh" ]; then
  set +u
  # shellcheck source=/dev/null
  . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1 || true
  set -u
fi
NODE_BIN="$(command -v node || true)"
[ -n "$NODE_BIN" ] || die "node not found in PATH"

# The project lives on an external drive that is mounted at boot.
elapsed=0
while [ ! -d "$AURORA_DIR" ] && [ "$elapsed" -lt "$WAIT_SECONDS" ]; do
  [ "$elapsed" -eq 0 ] && log "waiting for $AURORA_DIR"
  sleep 1
  elapsed=$((elapsed + 1))
done
[ -d "$AURORA_DIR" ] || die "project directory not found: $AURORA_DIR"

# Autostart never installs dependencies: a missing tree means the ABI or
# install is broken and running npm here would be slow and surprising.
[ -d "$AURORA_DIR/node_modules" ] \
  || die "node_modules missing in $AURORA_DIR (run npm install there first)"

mkdir -p "$STATE_DIR"
if [ -f "$LOG_FILE" ] && [ "$(wc -c < "$LOG_FILE")" -gt "$LOG_MAX_BYTES" ]; then
  mv -f "$LOG_FILE" "$LOG_FILE.1" || die "cannot rotate $LOG_FILE"
fi

cd "$AURORA_DIR" || die "cannot cd to $AURORA_DIR"
export AURORA_PORT PORT="$AURORA_PORT"
log "starting '$SESSION_NAME' on port $AURORA_PORT (log $LOG_FILE)"
screen -L -Logfile "$LOG_FILE" -dmS "$SESSION_NAME" bash run-local.sh \
  || die "screen failed to start"

sleep 1
screen -ls 2>/dev/null | grep -qE "[0-9]+\.${SESSION_NAME}[[:space:]]" \
  || die "session exited immediately (port $AURORA_PORT busy?); see $LOG_FILE"

# Optional readiness check: a live session is not the same as a serving app.
if command -v curl >/dev/null 2>&1; then
  elapsed=0
  while [ "$elapsed" -lt "$WAIT_SECONDS" ]; do
    if curl -fsS --max-time 1 "http://127.0.0.1:${AURORA_PORT}/" >/dev/null 2>&1; then
      log "aurora is responding on port $AURORA_PORT"
      exit 0
    fi
    sleep 1
    elapsed=$((elapsed + 1))
  done
  die "aurora did not respond on port $AURORA_PORT after ${WAIT_SECONDS}s; see $LOG_FILE"
fi

log "started '$SESSION_NAME' on port $AURORA_PORT (curl not found, skipped readiness check)"
