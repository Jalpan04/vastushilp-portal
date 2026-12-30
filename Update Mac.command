#!/usr/bin/env bash
cd "$(dirname "$0")"
bash scripts/update-server.sh
echo ""
read -r -p "Press Enter to close this window..." _
