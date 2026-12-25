#!/bin/bash
# Turns on an automatic backup every day at 02:00 (macOS / Linux cron).
#   npm run db:schedule-backup          -> turn on
#   npm run db:schedule-backup -- off   -> turn off
# Check it with: crontab -l
set -euo pipefail
cd "$(dirname "$0")/.."
PROJECT="$(pwd)"
MARK="# job-portal-daily-backup"
LINE="0 2 * * * \"$PROJECT/scripts/backup.sh\" >> \"$PROJECT/backups/backup.log\" 2>&1 $MARK"

mkdir -p backups
CURRENT="$(crontab -l 2>/dev/null | grep -v "$MARK" || true)"
if [ "${1:-on}" = "off" ]; then
  printf '%s\n' "$CURRENT" | sed '/^$/d' | crontab -
  echo "Automatic daily backup turned OFF."
else
  { printf '%s\n' "$CURRENT" | sed '/^$/d'; echo "$LINE"; } | crontab -
  echo "Automatic daily backup turned ON: every day at 02:00 -> $PROJECT/backups (log: backups/backup.log)"
fi
