#!/usr/bin/env bash
set -euo pipefail

# One-command setup for hosting Sangath Studio Portal on a Mac mini / macOS (no Docker).
# 1. Verifies Node.js & pnpm
# 2. Creates .env + data directories with safe permissions
# 3. Optionally binds HOST to wired Ethernet IP (LAN-only)
# 4. Installs dependencies & builds Next.js
# 5. Registers launchd auto-start (starts on login/reboot, restarts on crash)
# 6. Installs daily 2:00 AM backup cron job (30-day retention, integrity checked)
# 7. Checks /api/health and prints the office URL

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
LABEL="com.sangath.portal"
PLIST_DIR="$HOME/Library/LaunchAgents"
PLIST_PATH="$PLIST_DIR/$LABEL.plist"
LOG_DIR="$APP_DIR/data/logs"

cd "$APP_DIR"

echo ""
echo "  Sangath Studio Portal - Mac Setup (No Docker)"
echo "  ----------------------------------------------"
echo ""

if [ "$(uname -s)" != "Darwin" ]; then
  echo "Warning: this script is designed for macOS. Use DEPLOY.md on Linux."
fi

# 1. Check Node.js
if ! command -v node >/dev/null 2>&1; then
  echo "ERROR: Node.js is not installed."
  echo "Install Node.js 22 LTS from https://nodejs.org (or run: brew install node@22)"
  exit 1
fi
NODE_BIN="$(command -v node)"
echo "[1/6] Found Node.js: $("$NODE_BIN" -v) ($NODE_BIN)"

# Ensure pnpm is available
if ! command -v pnpm >/dev/null 2>&1; then
  if command -v corepack >/dev/null 2>&1; then
    corepack enable || true
  fi
fi
if ! command -v pnpm >/dev/null 2>&1; then
  echo "ERROR: pnpm is not available. Run: npm install -g pnpm"
  exit 1
fi

# 2. Prepare .env and folders
echo "[2/6] Preparing .env and data folders..."
bash "$SCRIPT_DIR/setup-server.sh"
mkdir -p "$LOG_DIR" "$PLIST_DIR"

# Read PORT from .env
PORT="$(grep -E '^PORT=' "$APP_DIR/.env" | tail -n 1 | cut -d= -f2- | tr -d '\r"' || true)"
PORT="${PORT:-3000}"

# Detect Ethernet / LAN IP (en0 is typically wired Ethernet on Mac mini)
LAN_IP=""
if command -v ipconfig >/dev/null 2>&1; then
  LAN_IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"
fi

if [ -n "$LAN_IP" ]; then
  echo ""
  echo "Detected local IP: $LAN_IP"
  if [ -t 0 ]; then
    read -r -p "Lock portal to $LAN_IP only (wired LAN only)? [Y/n]: " LOCK_CHOICE || true
    LOCK_CHOICE="${LOCK_CHOICE:-Y}"
    if [[ "$LOCK_CHOICE" =~ ^[Yy]$ ]]; then
      sed -i '' "s/^HOST=.*/HOST=$LAN_IP/" "$APP_DIR/.env"
      echo "Bound HOST=$LAN_IP in .env"
    fi
  fi
fi

HOST_VAL="$(grep -E '^HOST=' "$APP_DIR/.env" | tail -n 1 | cut -d= -f2- | tr -d '\r"' || true)"
HOST_VAL="${HOST_VAL:-0.0.0.0}"

# 3. Install & build
echo "[3/6] Installing packages and building portal..."
pnpm install --frozen-lockfile
pnpm build

# 4. Install launchd auto-start agent
echo "[4/6] Setting up macOS auto-start ($LABEL)..."
cat > "$PLIST_PATH" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>$LABEL</string>
  <key>WorkingDirectory</key>
  <string>$APP_DIR</string>
  <key>ProgramArguments</key>
  <array>
    <string>$NODE_BIN</string>
    <string>$APP_DIR/scripts/start-server.mjs</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>NODE_ENV</key>
    <string>production</string>
    <key>PATH</key>
    <string>/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>StandardOutPath</key>
  <string>$LOG_DIR/portal.log</string>
  <key>StandardErrorPath</key>
  <string>$LOG_DIR/portal-error.log</string>
</dict>
</plist>
PLIST

launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST_PATH"
launchctl kickstart -k "gui/$(id -u)/$LABEL"

# 5. Daily 2:00 AM backup cron job (idempotent)
echo "[5/6] Scheduling daily 2:00 AM backup..."
CRON_LINE="0 2 * * * /bin/bash \"$APP_DIR/scripts/backup-portal.sh\" >> \"$LOG_DIR/backup.log\" 2>&1"
EXISTING_CRON="$(crontab -l 2>/dev/null || true)"
if ! printf '%s\n' "$EXISTING_CRON" | grep -Fq "scripts/backup-portal.sh"; then
  (printf '%s\n' "$EXISTING_CRON"; printf '%s\n' "$CRON_LINE") | crontab -
  echo "Added daily backup cron job."
else
  echo "Daily backup cron job already installed."
fi

# 6. Health check
echo "[6/6] Checking portal health..."
PROBE_HOST="127.0.0.1"
if [ "$HOST_VAL" != "0.0.0.0" ] && [ "$HOST_VAL" != "127.0.0.1" ]; then
  PROBE_HOST="$HOST_VAL"
fi

OK=0
for _ in 1 2 3 4 5 6 7 8 9 10; do
  if curl -sf "http://${PROBE_HOST}:${PORT}/api/health" >/dev/null 2>&1; then
    OK=1
    break
  fi
  sleep 1
done

echo ""
if [ "$OK" -eq 1 ]; then
  echo "Setup complete! Portal is live."
  echo "  URL on office LAN : http://${PROBE_HOST}:${PORT}"
  echo "  Update later with : bash scripts/update-server.sh"
  echo "  Manual backup     : bash scripts/backup-portal.sh"
  echo "  Logs              : $LOG_DIR/portal.log"
else
  echo "WARNING: /api/health did not respond yet."
  echo "Check errors with: tail -n 50 \"$LOG_DIR/portal-error.log\""
  exit 1
fi
echo ""
