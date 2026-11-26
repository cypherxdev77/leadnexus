#!/usr/bin/env bash
# Sauvegarde LeadNexus — wrapper vers scripts/backup_db.py
# Usage : ./scripts/backup_db.sh   |   BACKUP_DIR=/var/backups/leadnexus ./scripts/backup_db.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
exec python3 "$ROOT/scripts/backup_db.py" "$@"
