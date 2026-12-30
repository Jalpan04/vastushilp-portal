#!/usr/bin/env bash
set -euo pipefail

# Daily backup for Sangath Studio Portal (SQLite + uploaded files).
# Safe to run while the server is online and from cron on Linux or macOS.

export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:$PATH"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$APP_DIR"

DATA_ROOT="${DATA_ROOT:-$APP_DIR/data}"
DB_PATH="${SQLITE_PATH:-$DATA_ROOT/portal.db}"
UPLOADS_DIR="${DATA_DIR:-$DATA_ROOT/files}"
BACKUP_ROOT="${BACKUP_ROOT:-$DATA_ROOT/backups}"
LOG_DIR="$DATA_ROOT/logs"
KEEP_DAYS="${KEEP_DAYS:-30}"

STAMP="$(date +%Y-%m-%d_%H%M%S)"
DEST="$BACKUP_ROOT/$STAMP"

mkdir -p "$BACKUP_ROOT" "$DEST"
chmod 700 "$BACKUP_ROOT" "$DEST"

if [ -f "$DB_PATH" ]; then
  if command -v sqlite3 >/dev/null 2>&1; then
    sqlite3 "$DB_PATH" ".backup '$DEST/portal.db'"
    CHECK="$(sqlite3 "$DEST/portal.db" "PRAGMA integrity_check;" | head -n 1)"
  else
    CHECK="$(node -e "
      const Database = require('better-sqlite3');
      const src = new Database(process.argv[1], { readonly: true });
      src.backup(process.argv[2]).then(() => {
        src.close();
        const dst = new Database(process.argv[2], { readonly: true });
        const row = dst.prepare('PRAGMA integrity_check').get();
        dst.close();
        console.log(Object.values(row)[0]);
      }).catch(e => { console.error(e); process.exit(1); });
    " "$DB_PATH" "$DEST/portal.db")"
  fi
  chmod 600 "$DEST/portal.db"
  if [ "$CHECK" != "ok" ]; then
    echo "ERROR: backup integrity check failed: $CHECK" >&2
    exit 1
  fi
  echo "Backed up database to $DEST/portal.db (integrity: ok)"
else
  echo "Warning: database not found at $DB_PATH"
fi

if [ -d "$UPLOADS_DIR" ]; then
  cp -a "$UPLOADS_DIR" "$DEST/files"
  echo "Backed up files to $DEST/files"
fi

# Rotate logs > 10 MB so portal logs never fill disk
if [ -d "$LOG_DIR" ]; then
  for logfile in "$LOG_DIR/portal.log" "$LOG_DIR/portal-error.log" "$LOG_DIR/backup.log"; do
    if [ -f "$logfile" ]; then
      SIZE_BYTES="$(wc -c < "$logfile" | tr -d ' ')"
      if [ "$SIZE_BYTES" -gt 10485760 ]; then
        tail -n 500 "$logfile" > "$logfile.tmp" && mv "$logfile.tmp" "$logfile"
      fi
    fi
  done
fi

find "$BACKUP_ROOT" -mindepth 1 -maxdepth 1 -type d -mtime +"$KEEP_DAYS" -exec rm -rf {} +
echo "Backup complete: $DEST (retention: ${KEEP_DAYS} days)"
