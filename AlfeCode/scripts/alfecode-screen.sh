#!/usr/bin/env bash
# Run AlfeCode locally in a detached screen session.
#
# Install:
#   cp alfecode-screen.sh ~/.local/bin/
#   chmod +x ~/.local/bin/alfecode-screen.sh
#   edit ALFECODE_DIR below
#
#   screen -r alfecode       attach
#   Ctrl-a d                 detach

set -u

ALFECODE_DIR="${ALFECODE_DIR:-/media/syl/512gb ext41/git/alfmir.ai_v4_squash_1026/AlfeCode}"
SESSION_NAME="alfecode"
HTTPS_PORT="${HTTPS_PORT:-8443}"
HTTP_TO_HTTPS_REDIRECT_PORT="${HTTP_TO_HTTPS_REDIRECT_PORT:-8080}"
SERVER_PORT="${SERVER_PORT:-3333}"
WAIT_SECONDS="${WAIT_SECONDS:-15}"
NETWORK_WAIT_SECONDS="${NETWORK_WAIT_SECONDS:-60}"
READY_SECONDS="${READY_SECONDS:-90}"
STATE_DIR="${XDG_STATE_HOME:-$HOME/.local/state}/alfecode"
LOG_FILE="$STATE_DIR/alfecode.log"
LOG_MAX_BYTES="5242880"

log() { printf '%s [alfecode] %s\n' "$(date '+%F %T')" "$*" >&2; }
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

# The project may live on an external drive that is mounted at boot.
elapsed=0
while [ ! -d "$ALFECODE_DIR" ] && [ "$elapsed" -lt "$WAIT_SECONDS" ]; do
  [ "$elapsed" -eq 0 ] && log "waiting for $ALFECODE_DIR"
  sleep 1
  elapsed=$((elapsed + 1))
done
[ -d "$ALFECODE_DIR" ] || die "project directory not found: $ALFECODE_DIR"

# Autostart never installs dependencies: a missing tree means the install is
# broken, and npm install at boot would be slow and surprising.
[ -d "$ALFECODE_DIR/node_modules" ] \
  || die "node_modules missing in $ALFECODE_DIR (run npm install there first)"

# run.sh fetches and pulls before starting, so give the network a moment to
# come up after boot. It still starts if the wait expires.
if git -C "$ALFECODE_DIR" remote get-url origin >/dev/null 2>&1; then
  elapsed=0
  while [ "$elapsed" -lt "$NETWORK_WAIT_SECONDS" ]; do
    [ "$elapsed" -eq 0 ] && log "waiting for git remote"
    if GIT_TERMINAL_PROMPT=0 timeout 5 git -C "$ALFECODE_DIR" ls-remote --exit-code origin HEAD >/dev/null 2>&1; then
      break
    fi
    sleep 2
    elapsed=$((elapsed + 2))
  done
fi

mkdir -p "$STATE_DIR"
if [ -f "$LOG_FILE" ] && [ "$(wc -c < "$LOG_FILE")" -gt "$LOG_MAX_BYTES" ]; then
  mv -f "$LOG_FILE" "$LOG_FILE.1" || die "cannot rotate $LOG_FILE"
fi

cd "$ALFECODE_DIR" || die "cannot cd to $ALFECODE_DIR"
export HTTPS_PORT HTTP_TO_HTTPS_REDIRECT_PORT SERVER_PORT
log "starting '$SESSION_NAME' on https://127.0.0.1:$HTTPS_PORT and http://127.0.0.1:$SERVER_PORT (log $LOG_FILE)"
screen -L -Logfile "$LOG_FILE" -dmS "$SESSION_NAME" bash run.sh \
  || die "screen failed to start"

sleep 1
screen -ls 2>/dev/null | grep -qE "[0-9]+\.${SESSION_NAME}[[:space:]]" \
  || die "session exited immediately (port $HTTPS_PORT or $SERVER_PORT busy?); see $LOG_FILE"

# Optional readiness check: a live session is not the same as a serving app.
# run.sh pulls, installs dependencies and checks qwen before the server listens,
# so the readiness window is longer than the screen startup window.
if command -v curl >/dev/null 2>&1; then
  elapsed=0
  while [ "$elapsed" -lt "$READY_SECONDS" ]; do
    if curl -fsS --max-time 1 "http://127.0.0.1:${SERVER_PORT}/" >/dev/null 2>&1; then
      log "alfecode is responding on port $SERVER_PORT"
      exit 0
    fi
    screen -ls 2>/dev/null | grep -qE "[0-9]+\.${SESSION_NAME}[[:space:]]" \
      || die "session exited during startup; see $LOG_FILE"
    sleep 1
    elapsed=$((elapsed + 1))
  done
  die "alfecode did not respond on port $SERVER_PORT after ${READY_SECONDS}s; see $LOG_FILE"
fi

log "started '$SESSION_NAME' on port $SERVER_PORT (curl not found, skipped readiness check)"
