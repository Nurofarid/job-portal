#!/bin/bash
# Restores the job_portal database from a backup file.
#   npm run db:restore                         -> restores the newest backup
#   npm run db:restore -- backups/FILE.dump    -> restores a chosen backup
# WARNING: the current data is replaced by the data in the backup.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="/opt/homebrew/bin:/opt/homebrew/opt/postgresql@18/bin:/usr/local/bin:$PATH"

DB_NAME="${DB_NAME:-job_portal}"
FILE="${1:-$(ls -t backups/"${DB_NAME}"_*.dump 2>/dev/null | head -1)}"
if [ -z "$FILE" ] || [ ! -f "$FILE" ]; then
  echo "No backup file found. Make one first with: npm run db:backup"
  exit 1
fi

echo "Restoring $DB_NAME from $FILE ..."
# --clean --if-exists: drop the current tables first, then recreate them from the backup
# --single-transaction: if anything fails, nothing is changed
pg_restore -d "$DB_NAME" --clean --if-exists --no-owner --single-transaction "$FILE"
echo "Done. Rows now: $(psql -d "$DB_NAME" -Atc "SELECT (SELECT COUNT(*) FROM users) || ' users, ' || (SELECT COUNT(*) FROM jobs) || ' jobs, ' || (SELECT COUNT(*) FROM applications) || ' applications'")"
