#!/usr/bin/env bash
set -euo pipefail

# One-time script to connect an already-deployed ZIP folder on Mac mini to GitHub.
# Never touches data/, .env, or Graphics & Communication/ (none of them are tracked in Git).

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_URL="${1:-https://github.com/Jalpan04/vastushilp-portal.git}"
BRANCH="${2:-master}"

cd "$APP_DIR"

if ! command -v git >/dev/null 2>&1; then
  echo "ERROR: git is not installed. Run: xcode-select --install"
  exit 1
fi

if [ -d "$APP_DIR/.git" ]; then
  echo "This folder is already linked to Git:"
  git remote -v
  echo "Run: bash scripts/update-server.sh"
  exit 0
fi

echo "Linking $APP_DIR to $REPO_URL ($BRANCH)..."
echo "Your live data/, .env, and Graphics & Communication/ folders will NOT be touched."
echo ""

git init
git config core.fileMode false
git remote add origin "$REPO_URL"
git fetch origin "$BRANCH"
git checkout -f -B "$BRANCH" "origin/$BRANCH"
git branch --set-upstream-to="origin/$BRANCH" "$BRANCH" >/dev/null 2>&1 || true

chmod +x "$APP_DIR/Setup Mac.command" "$APP_DIR/Update Mac.command" "$APP_DIR"/scripts/*.sh 2>/dev/null || true

echo ""
echo "Linked to GitHub! From now on, update anytime with:"
echo "  bash scripts/update-server.sh   (or double-click Update Mac.command)"
echo ""
bash "$SCRIPT_DIR/update-server.sh"
