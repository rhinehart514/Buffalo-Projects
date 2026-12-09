#!/usr/bin/env bash
# Creates or updates the production cron jobs in Cloud Scheduler. Each job
# calls a /api/cron/* route with `Authorization: Bearer $CRON_SECRET`, the
# header cronAuthorized() checks. Schedules are UTC.
#
# The secret is read from Secret Manager (the same one App Hosting serves), so
# rotating it means: add a secret version, roll out, rerun this script.
#
# Usage: scripts/schedule-crons.sh [--resume]
#   A new job is created paused, so it never runs beside another scheduler;
#   an update keeps the job's state. --resume turns every job on.
set -euo pipefail

PROJECT="${GCP_PROJECT:-buffalo-projects-4ca32}"
REGION="${SCHEDULER_REGION:-us-central1}"
SITE="${CRON_SITE:-https://buffaloprojects.com}"

# name | schedule (UTC) | path | attempt deadline
JOBS=(
  "data-freshness|0 15 * * *|/api/cron/data-freshness|60s"
  "record-notices|7 * * * *|/api/cron/record-notices|140s"
  "record-read|30 9 * * *|/api/cron/record-read|240s"
  "record-watches|17 4 * * *|/api/cron/record-watches|240s"
)

# Jobs whose routes are gone: removed so they stop calling a 404.
RETIRED=(project-import)

mode="${1:-}"
gc() { gcloud --project="$PROJECT" "$@"; }

# Jobs that stay paused while their route is switched off: record-notices does
# nothing unless RECORD_NOTICES=1, and waking the server hourly to say so
# costs a cold start each time. Pass RECORD_NOTICES=1 to resume it too.
PAUSED_WHILE_OFF=(record-notices)

if [[ "$mode" == --resume ]]; then
  for job in "${JOBS[@]}"; do
    name="${job%%|*}"
    if [[ "${RECORD_NOTICES:-}" != 1 && " ${PAUSED_WHILE_OFF[*]} " == *" $name "* ]]; then
      continue
    fi
    gc scheduler jobs resume "$name" --location="$REGION" --quiet
  done
  exit 0
fi

for name in "${RETIRED[@]}"; do
  if gc scheduler jobs describe "$name" --location="$REGION" >/dev/null 2>&1; then
    gc scheduler jobs delete "$name" --location="$REGION" --quiet >/dev/null
    echo "$name: deleted (retired)"
  fi
done

secret="$(gc secrets versions access latest --secret=CRON_SECRET)"
[[ -n "$secret" ]] || { echo "CRON_SECRET is empty in Secret Manager." >&2; exit 1; }

for job in "${JOBS[@]}"; do
  IFS='|' read -r name schedule path deadline <<<"$job"
  args=(--location="$REGION" --schedule="$schedule" --time-zone=UTC
    --uri="$SITE$path" --http-method=GET --attempt-deadline="$deadline"
    --max-retry-attempts=0)
  if gc scheduler jobs describe "$name" --location="$REGION" >/dev/null 2>&1; then
    gc scheduler jobs update http "$name" "${args[@]}" \
      --update-headers="Authorization=Bearer $secret" --quiet >/dev/null
  else
    gc scheduler jobs create http "$name" "${args[@]}" \
      --headers="Authorization=Bearer $secret" --quiet >/dev/null
    gc scheduler jobs pause "$name" --location="$REGION" --quiet >/dev/null
  fi
  echo "$name: $schedule $path"
done
