#!/usr/bin/env bash
# Nightly SQLite backup via the running api container (online backup API, safe while in use).
# Usage: deploy/backup.sh            (BACKUP_DIR defaults to ./backups, KEEP_DAYS to 14)
# Cron (set up by install-pi.sh in /etc/cron.d/motion-backup):
#        30 3 * * * root bash /opt/motion/deploy/backup.sh >> /opt/motion/backups/backup.log 2>&1
set -euo pipefail
cd "$(dirname "$0")/.."
BACKUP_DIR="${BACKUP_DIR:-$PWD/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
mkdir -p "$BACKUP_DIR"
stamp="$(date +%Y%m%d-%H%M%S)"
tmp="/app/data/backup-$stamp.db"
docker compose exec -T api python -c "
import sqlite3, sys
src = sqlite3.connect('data/sdf_lift.db'); dst = sqlite3.connect('$tmp')
src.backup(dst); dst.close(); src.close()"
docker compose cp "api:$tmp" "$BACKUP_DIR/sdf_lift-$stamp.db"
docker compose exec -T api rm -f "$tmp"
gzip -f "$BACKUP_DIR/sdf_lift-$stamp.db"
find "$BACKUP_DIR" -name 'sdf_lift-*.db.gz' -mtime +"$KEEP_DAYS" -delete
echo "$(date -Is) backup ok: sdf_lift-$stamp.db.gz"
