#!/usr/bin/env bash
set -euo pipefail

# One-command setup for hosting Sangath Studio Portal on a Mac mini / macOS (no Docker).

export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:$PATH"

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

# Restore execute permissions (Windows ZIPs strip +x)
chmod +x "$APP_DIR/Setup Mac.command" "$APP_DIR"/scripts/*.sh 2>/dev/null || true

if [ "$(uname -s)" != "Darwin" ]; then
  echo "Warning: this script is designed for macOS. Use DEPLOY.md on Linux."
fi

# 1. Check Node.js (>= 20) and Xcode Command Line Tools
if ! command -v node >/dev/null 2>&1; then
  echo "ERROR: Node.js is not installed."
  echo "Download Node.js 22 LTS from https://nodejs.org (or run: brew install node@22)"
  exit 1
fi
NODE_BIN="$(command -v node)"
NODE_MAJOR="$("$NODE_BIN" -p "process.versions.node.split('.')[0]")"
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "ERROR: Node.js $("$NODE_BIN" -v) is too old. Please install Node.js 22 LTS from https://nodejs.org"
  exit 1
fi
echo "[1/6] Found Node.js: $("$NODE_BIN" -v) ($NODE_BIN)"

if [ "$(uname -s)" = "Darwin" ] && ! xcode-select -p >/dev/null 2>&1; then
  echo "NOTE: Xcode Command Line Tools not detected."
  echo "If package install fails while building better-sqlite3, run: xcode-select --install"
fi

# Ensure pnpm is available
if ! command -v pnpm >/dev/null 2>&1; then
  if command -v corepack >/dev/null 2>&1; then
    corepack enable || true
  fi
fi
if ! command -v pnpm >/dev/null 2>&1; then
  if command -v npm >/dev/null 2>&1; then
    echo "Installing pnpm globally..."
    npm install -g pnpm || {
      echo "Permission error installing pnpm. Run: sudo npm install -g pnpm"
      echo "Then re-run: bash scripts/mac-setup.sh"
      exit 1
    }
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

PORT="$(grep -E '^PORT=' "$APP_DIR/.env" | tail -n 1 | cut -d= -f2- | tr -d '\r"' || true)"
PORT="${PORT:-3000}"

LAN_IP=""
if command -v ipconfig >/dev/null 2>&1; then
  LAN_IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"
fi

# Read the Mac's existing hostname and LAN IP without renaming anything
# (renaming a shared office Mac can affect Archicad/BIMcloud or other network services).
PORTAL_HOSTNAME="localhost"
if [ "$(uname -s)" = "Darwin" ]; then
  CURRENT_LH="$(scutil --get LocalHostName 2>/dev/null || true)"
  if [ -n "$CURRENT_LH" ]; then
    PORTAL_HOSTNAME="${CURRENT_LH}.local"
  fi
fi

PRIMARY_URL="http://${PORTAL_HOSTNAME}:${PORT}"
if [ -n "$LAN_IP" ]; then
  PRIMARY_URL="http://${LAN_IP}:${PORT}"
fi

# Keep HOST=0.0.0.0 so a router IP change can never break startup (EADDRNOTAVAIL)
sed -i '' "s/^HOST=.*/HOST=0.0.0.0/" "$APP_DIR/.env" 2>/dev/null || sed -i "s/^HOST=.*/HOST=0.0.0.0/" "$APP_DIR/.env"
sed -i '' "s|^NEXT_PUBLIC_PORTAL_URL=.*|NEXT_PUBLIC_PORTAL_URL=${PRIMARY_URL}|" "$APP_DIR/.env" 2>/dev/null || sed -i "s|^NEXT_PUBLIC_PORTAL_URL=.*|NEXT_PUBLIC_PORTAL_URL=${PRIMARY_URL}|" "$APP_DIR/.env"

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
  <key>ThrottleInterval</key>
  <integer>5</integer>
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

# 5. Daily 2:00 AM backup cron job (disabled for now — uncomment to enable)
echo "[5/6] Skipping automatic daily backups (disabled)."
# CRON_LINE="0 2 * * * /bin/bash \"$APP_DIR/scripts/backup-portal.sh\" >> \"$LOG_DIR/backup.log\" 2>&1"
# EXISTING_CRON="$(crontab -l 2>/dev/null || true)"
# if ! printf '%s\n' "$EXISTING_CRON" | grep -Fq "scripts/backup-portal.sh"; then
#   if [ -n "$EXISTING_CRON" ]; then
#     printf '%s\n%s\n' "$EXISTING_CRON" "$CRON_LINE" | crontab -
#   else
#     printf '%s\n' "$CRON_LINE" | crontab -
#   fi
#   echo "Added daily backup cron job."
# else
#   echo "Daily backup cron job already installed."
# fi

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
  if [ -n "$LAN_IP" ]; then
    echo "  Office URL (Mac & Windows) : http://${LAN_IP}:${PORT}"
  fi
  echo "  Host Mac URL               : http://localhost:${PORT}"
  if [ "$PORTAL_HOSTNAME" != "localhost" ]; then
    echo "  macOS .local URL           : http://${PORTAL_HOSTNAME}:${PORT}"
  fi
  echo "  Tip: Lock ${LAN_IP:-the Mac IP} with a router DHCP reservation so bookmarks never change."
  echo "  Admin logins      : Raghuveer, Jalpan (default password: 1234 — change after login)"
  echo "  Manual backup     : bash scripts/backup-portal.sh"
  echo "  Logs              : $LOG_DIR/portal.log"
else
  echo "WARNING: /api/health did not respond yet."
  echo "Check errors with: tail -n 50 \"$LOG_DIR/portal-error.log\""
  exit 1
fi
echo ""
