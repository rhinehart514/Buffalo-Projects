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
#   an update keeps the job's state (a paused job stays paused), so rerunning
#   this is safe. --resume turns every job on.
#
# A failed attempt (any non-2xx, or no answer) is retried with backoff until
# the retries run out or the next scheduled run, whichever comes first. Every
# route is safe to call twice: record-read resumes from its cursor,
# record-notices remembers what it last told each person, employer-questions
# takes an employer's one turn a month before asking, and data-freshness
# throttles its alert emails.
# A job that still fails, or never ran, turns the cron alarm red
# (.github/workflows/crons.yml, scripts/check-crons.mjs).
set -euo pipefail

PROJECT="${GCP_PROJECT:-buffalo-projects-4ca32}"
REGION="${SCHEDULER_REGION:-us-central1}"
SITE="${CRON_SITE:-https://buffaloprojects.com}"

# Retries: a nightly job tries 5 more times over about 2h15m (5, 10, 20, 40,
# 60 minutes apart), long enough to ride out a short Google-side outage. The
# hourly job tries twice more within a few minutes; the next hour catches up.
NIGHTLY_RETRY="5|300s|3600s|4"
HOURLY_RETRY="2|120s|600s|2"

# name | schedule (UTC) | path | attempt deadline | retry
# scripts/check-crons.mjs reads these rows: they are the one list of jobs.
JOBS=(
  "data-freshness|0 15 * * *|/api/cron/data-freshness|60s|$NIGHTLY_RETRY"
  "employer-questions|0 14 * * *|/api/cron/employer-questions|240s|$NIGHTLY_RETRY"
  "record-notices|7 * * * *|/api/cron/record-notices|140s|$HOURLY_RETRY"
  "record-read|30 9 * * *|/api/cron/record-read|240s|$NIGHTLY_RETRY"
)

# Jobs whose routes are gone: removed so they stop calling a 404.
RETIRED=(project-import record-watches)

mode="${1:-}"
gc() { gcloud --project="$PROJECT" "$@"; }

if [[ "$mode" == --resume ]]; then
  for job in "${JOBS[@]}"; do
    gc scheduler jobs resume "${job%%|*}" --location="$REGION" --quiet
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
  IFS='|' read -r name schedule path deadline attempts min_backoff max_backoff doublings <<<"$job"
  args=(--location="$REGION" --schedule="$schedule" --time-zone=UTC
    --uri="$SITE$path" --http-method=GET --attempt-deadline="$deadline"
    --max-retry-attempts="$attempts" --max-retry-duration=0s
    --min-backoff="$min_backoff" --max-backoff="$max_backoff"
    --max-doublings="$doublings")
  if gc scheduler jobs describe "$name" --location="$REGION" >/dev/null 2>&1; then
    gc scheduler jobs update http "$name" "${args[@]}" \
      --update-headers="Authorization=Bearer $secret" --quiet >/dev/null
  else
    gc scheduler jobs create http "$name" "${args[@]}" \
      --headers="Authorization=Bearer $secret" --quiet >/dev/null
    gc scheduler jobs pause "$name" --location="$REGION" --quiet >/dev/null
  fi
  echo "$name: $schedule $path (retries $attempts, $min_backoff to $max_backoff)"
done
