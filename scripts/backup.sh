#!/bin/bash
# Makes a full backup of the job_portal database with pg_dump.
#   npm run db:backup            -> backups/job_portal_YYYY-MM-DD_HH-MM-SS.dump
# Backups older than KEEP_DAYS (default 7) are deleted, so the folder never fills up.
set -euo pipefail
cd "$(dirname "$0")/.."

# cron runs with a very short PATH, so add the usual Homebrew locations of pg_dump
export PATH="/opt/homebrew/bin:/opt/homebrew/opt/postgresql@18/bin:/usr/local/bin:$PATH"

DB_NAME="${DB_NAME:-job_portal}"
KEEP_DAYS="${KEEP_DAYS:-7}"
BACKUP_DIR="backups"
STAMP="$(date +%Y-%m-%d_%H-%M-%S)"
FILE="$BACKUP_DIR/${DB_NAME}_${STAMP}.dump"

mkdir -p "$BACKUP_DIR"
# -Fc = custom format: compressed, and pg_restore can restore all or part of it
pg_dump -d "$DB_NAME" -Fc -f "$FILE"

# check the file is a valid backup by reading its table of contents
TABLES=$(pg_restore --list "$FILE" | grep -c "TABLE DATA" || true)
echo "$(date '+%Y-%m-%d %H:%M:%S')  Backup saved: $FILE ($(du -h "$FILE" | cut -f1), $TABLES tables with data)"

# remove old backups
find "$BACKUP_DIR" -name "${DB_NAME}_*.dump" -mtime +"$KEEP_DAYS" -print -delete | sed 's/^/Deleted old backup: /'
