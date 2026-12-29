#!/usr/bin/env bash
set -euo pipefail

# One-command update for Sangath Studio Portal (macOS launchd or Linux systemd, no Docker).
# 1. Backs up SQLite + uploaded files (integrity verified)
# 2. Pulls latest changes from Git
# 3. Installs dependencies & rebuilds
# 4. Restarts the portal service and verifies /api/health

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
SERVICE_NAME="${SERVICE_NAME:-sangath-portal}"
LAUNCHD_LABEL="${LAUNCHD_LABEL:-com.sangath.portal}"
PORT="${PORT:-3000}"
HOST="${HOST:-0.0.0.0}"

cd "$APP_DIR"

if [ -f "$APP_DIR/.env" ]; then
  PORT_FROM_ENV="$(grep -E '^PORT=' "$APP_DIR/.env" | tail -n 1 | cut -d= -f2- | tr -d '\r"' || true)"
  HOST_FROM_ENV="$(grep -E '^HOST=' "$APP_DIR/.env" | tail -n 1 | cut -d= -f2- | tr -d '\r"' || true)"
  [ -n "$PORT_FROM_ENV" ] && PORT="$PORT_FROM_ENV"
  [ -n "$HOST_FROM_ENV" ] && HOST="$HOST_FROM_ENV"
fi

echo "[1/5] Backing up database and files..."
bash "$SCRIPT_DIR/backup-portal.sh"

echo "[2/5] Pulling latest code..."
git pull --ff-only

echo "[3/5] Installing dependencies and building..."
pnpm install --frozen-lockfile
pnpm build

echo "[4/5] Restarting portal service..."
if [ "$(uname -s)" = "Darwin" ] && launchctl print "gui/$(id -u)/$LAUNCHD_LABEL" >/dev/null 2>&1; then
  launchctl kickstart -k "gui/$(id -u)/$LAUNCHD_LABEL"
  sleep 2
elif command -v systemctl >/dev/null 2>&1 && systemctl list-unit-files | grep -q "^${SERVICE_NAME}\.service"; then
  sudo systemctl restart "$SERVICE_NAME"
  sleep 2
else
  echo "  No active launchd/systemd service found; restart your Node process manually."
fi

echo "[5/5] Checking health..."
PROBE_HOST="127.0.0.1"
if [ "$HOST" != "0.0.0.0" ] && [ "$HOST" != "127.0.0.1" ]; then
  PROBE_HOST="$HOST"
fi

if command -v curl >/dev/null 2>&1; then
  OK=0
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    if curl -sf "http://${PROBE_HOST}:${PORT}/api/health" >/dev/null 2>&1; then
      OK=1
      break
    fi
    sleep 1
  done
  if [ "$OK" -eq 1 ]; then
    echo "Update complete. Portal is healthy at http://${PROBE_HOST}:${PORT}"
  else
    echo "Warning: /api/health did not respond yet."
    exit 1
  fi
else
  echo "Update complete."
fi
