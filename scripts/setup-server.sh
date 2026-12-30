#!/usr/bin/env bash
set -euo pipefail

# First-time setup helper for a Linux or macOS server running Sangath Studio Portal (no Docker).

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$APP_DIR"

mkdir -p "$APP_DIR/data/files" "$APP_DIR/Graphics & Communication"
chmod 700 "$APP_DIR/data" "$APP_DIR/data/files"

if [ ! -f "$APP_DIR/.env" ]; then
  cp "$APP_DIR/.env.example" "$APP_DIR/.env"
  if command -v openssl >/dev/null 2>&1; then
    SECRET="$(openssl rand -hex 32)"
    if [ "$(uname -s)" = "Darwin" ]; then
      sed -i '' "s/^SESSION_SECRET=.*/SESSION_SECRET=$SECRET/" "$APP_DIR/.env"
    else
      sed -i "s/^SESSION_SECRET=.*/SESSION_SECRET=$SECRET/" "$APP_DIR/.env"
    fi
    echo "Created .env with a generated SESSION_SECRET."
  else
    echo "Created .env from .env.example. Please set SESSION_SECRET manually."
  fi
else
  echo ".env already exists; leaving it unchanged."
fi

chmod 600 "$APP_DIR/.env"
for dbfile in "$APP_DIR/data/portal.db" "$APP_DIR/data/portal.db-wal" "$APP_DIR/data/portal.db-shm"; do
  if [ -f "$dbfile" ]; then
    chmod 600 "$dbfile"
  fi
done

chmod +x "$APP_DIR/scripts/backup-portal.sh" "$APP_DIR/scripts/update-server.sh"

echo ""
echo "Setup ready in: $APP_DIR"
echo "1. Review .env (set HOST to your Ethernet IP if restricting to wired LAN only)."
echo "2. Copy existing data/ (portal.db and files/) from the old PC if migrating."
echo "3. Install & build:"
echo "     corepack enable && pnpm install --frozen-lockfile && pnpm build"
echo "4. Enable auto-start (systemd on Linux, or launchd on Mac mini)."
echo "5. For future updates, just run:"
echo "     bash scripts/update-server.sh"
echo ""
