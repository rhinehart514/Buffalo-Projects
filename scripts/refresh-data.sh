#!/usr/bin/env bash
# The daily jobs and events refresh. scripts/refresh-data-local.sh (launchd on
# a maintainer's Mac) and scripts/refresh-cloud.sh (a Cloud Run job) check out
# main and run this.
#
# Run it from the root of a checkout it may reset: it moves to the latest main,
# refreshes the snapshots, validates them, publishes the six files, waits
# until the public API serves the new snapshot, sends saved-search digests,
# notifies search engines and summarizes search demand.
#
# Publishing depends on SNAPSHOT_SOURCE (apps/web/src/composition/publicReadsSnapshots.ts):
#   bundled (default)  commit the six files, rebase and push to main; App
#                      Hosting deploys main.
#   storage            pull the live store version first (the first-seen
#                      ledger and job history are state the refresh advances),
#                      publish a new store version, then roll out App Hosting
#                      on main; the build pulls that version. No commit.
#
# Guards (apps/web/src/ops/refreshRunner.ts): a Firestore lease stops
# overlapping runs, and a recent success stops a second publish. Each run
# writes refreshRuns/<run id> and emails ADMIN_EMAILS when it fails.
#
# Environment: TYPESAFE_API_KEY, FIREBASE_SERVICE_ACCOUNT_BASE64 (refresh);
# UNSUBSCRIBE_SECRET with RESEND_API_KEY/RESEND_FROM or SMTP_* as the fallback,
# ADMIN_EMAILS (mail); INDEXNOW_KEY (search engines); REFRESH_GITHUB_TOKEN (push
# from a machine without git credentials); SNAPSHOT_SOURCE=storage with
# APPHOSTING_BACKEND (and optionally SNAPSHOT_BUCKET, SNAPSHOT_PREFIX) to
# publish through the snapshot store.
#
# PUBLIC_RECORDS_REFRESH=1 (opt-in, off by default) also reads the public
# records that come before job postings (NYS Liquor Authority pending licenses,
# IDA project reports; apps/web/src/publicRecords) into
# apps/web/src/data/public-records.json and publishes it with the snapshots.
# In storage mode it travels under its own store pointer
# (optional/publicRecords/current.json), so the five-file pointer is
# unchanged. Its failure never fails the run: the last file stays and the
# summary says "public records failure". Unset, the run is exactly as before.
#
# --runner=cloud differs where a server differs: it needs the Firestore lease,
# rolls out through the App Hosting API with its own identity, commits the
# monthly edition only with REFRESH_GITHUB_TOKEN, and sends digests only with
# REFRESH_DIGESTS=1. --shadow (cloud only) collects and validates, takes no
# lease, publishes and sends nothing to anyone outside ADMIN_EMAILS, and
# reports where it read a source differently from the published snapshot.
#
# Usage: scripts/refresh-data.sh --runner=mac|cloud [--shadow] [--accept-growth] [--accept-drop] [--no-push] [--force]
# --accept-drop publishes source drops a person reviewed (see SOURCE_DROP_LIMITS).
set -euo pipefail

# Everything runs inside a function: bash reads a script as it executes, and
# the checkout below may rewrite this very file.
refresh_main() {
  RUNNER=""
  ACCEPT_GROWTH=""
  ACCEPT_DROP=""
  PUSH=1
  FORCE=""
  SHADOW=0
  for arg in "$@"; do
    case "$arg" in
      --runner=*) RUNNER="${arg#--runner=}" ;;
      --accept-growth) ACCEPT_GROWTH="--accept-growth" ;;
      --accept-drop) ACCEPT_DROP="--accept-drop" ;;
      --no-push) PUSH=0 ;;
      --force) FORCE="--force" ;;
      --shadow) SHADOW=1 ;;
      *) echo "Unknown argument: $arg" >&2; exit 2 ;;
    esac
  done
  if [[ "$RUNNER" != mac && "$RUNNER" != cloud ]]; then
    echo "--runner=mac or --runner=cloud is required" >&2
    exit 2
  fi
  if [[ "$SHADOW" == 1 && "$RUNNER" != cloud ]]; then
    echo "--shadow is for --runner=cloud" >&2
    exit 2
  fi

  REPO_URL="${BUFFALO_REPO_URL:-https://github.com/rhinehart514/Buffalo-Projects.git}"
  SITE="https://buffaloprojects.com"
  RUN_ID="${REFRESH_RUN_ID:-$RUNNER-$(date -u +%Y%m%dT%H%M%SZ)}"
  REPO_ROOT="$(pwd)"
  if [[ -z "${REFRESH_LOG_FILE:-}" ]]; then
    REFRESH_LOG_FILE="${TMPDIR:-/tmp}/refresh-$RUN_ID.log"
    exec > >(tee -a "$REFRESH_LOG_FILE") 2>&1
  fi
  ACQUIRED=0
  SUMMARY=""
  JOBS=skipped
  EVENTS=skipped
  PUBLIC=skipped
  DIGESTS=skipped
  CHANGED=0
  FAILED_SOURCES=""
  TESTS=skipped
  TEST_FAILURE_FILE=""
  DEPLOYED_SHA=""
  PUBLIC_RECORDS=skipped
  # Job sources behind a bot challenge after the run; any one needs a person.
  WALLED=0
  SOURCE_LOG_DIR="$(mktemp -d "${TMPDIR:-/tmp}/refresh-sources-XXXXXX")"
  SNAPSHOT_MODE=bundled
  BASE_DIR="$REPO_ROOT/apps/web/.cache/snapshot-base"
  # Where the reports write: a monthly jobs edition's JSON, the generated
  # registries and its CSV (apps/web/scripts/monthly-jobs-edition.ts), and a
  # week's accuracy check (apps/web/scripts/jobs-accuracy-audit.ts).
  EDITION_PATHS=(apps/web/src/data/reports apps/web/public/reports)
  ACCURACY_HISTORY=apps/web/src/data/reports/jobs-accuracy-history.json
  trap on_exit EXIT

  if [[ -n "${REFRESH_GITHUB_TOKEN:-}" ]]; then
    # Supply the token to this checkout's git on demand, so it never lands in a
    # remote URL, a log, or anyone's global config.
    # shellcheck disable=SC2016
    git config credential.https://github.com.helper \
      '!f() { test "$1" = get && echo username=x-access-token && echo "password=$REFRESH_GITHUB_TOKEN"; }; f'
  fi
  git config user.email >/dev/null 2>&1 || git config user.email "refresh@buffaloprojects.com"
  git config user.name >/dev/null 2>&1 || git config user.name "Buffalo Projects refresh"

  step "Checkout main"
  # Recent history is enough to rebase onto main; the full history is several GB.
  git remote set-url origin "$REPO_URL" 2>/dev/null || git remote add origin "$REPO_URL"
  fetch_main
  git checkout --quiet -B main origin/main
  git reset --quiet --hard origin/main
  git clean -fdq -e apps/web/.cache -e node_modules

  step "Install and build packages"
  corepack enable >/dev/null 2>&1 || true
  pnpm install --frozen-lockfile --silent
  pnpm -r --filter "./packages/**" build
  SNAPSHOT_MODE="$(snapshots mode)"
  echo "Snapshot source: $SNAPSHOT_MODE"
  if [[ "$SNAPSHOT_MODE" == storage && "$PUSH" == 1 && "$SHADOW" == 0 && -z "${APPHOSTING_BACKEND:-}" ]]; then
    echo "SNAPSHOT_SOURCE=storage deploys through an App Hosting rollout; APPHOSTING_BACKEND is not set."
    SUMMARY="missing APPHOSTING_BACKEND"
    exit 1
  fi

  if [[ "$SHADOW" == 1 ]]; then
    shadow_refresh
    return
  fi

  step "Take the refresh lease ($RUN_ID)"
  local acquire_status=0
  run_bookkeeping acquire "--runner=$RUNNER" "--run-id=$RUN_ID" $FORCE || acquire_status=$?
  if [[ "$acquire_status" == 3 ]]; then
    SUMMARY="stood down"
    exit 0
  elif [[ "$acquire_status" != 0 ]]; then
    echo "Could not take the refresh lease; stopping so two runs can't overlap."
    exit 1
  fi
  ACQUIRED=1

  # Jobs and events are independent sources in separate files, and a failed
  # refresh writes nothing (atomic writes after validation), so one failure
  # doesn't hold back the other: the healthy source is published, the failed
  # one keeps its last published snapshot, and the run still ends as a failure
  # with the failed step's output in refreshRuns/<id> and the alert email.
  if [[ "$SNAPSHOT_MODE" == storage ]]; then
    step "Pull the published snapshots"
    pull_published_snapshots
    if [[ "${PUBLIC_RECORDS_REFRESH:-}" == 1 ]]; then
      # The ledger it advances is the published one; none yet keeps the checkout's.
      snapshots pull-optional --name=publicRecords "--base-dir=$BASE_DIR" ||
        echo "Could not pull the published public records; folding into the checkout's copy."
    fi
  fi

  # Early each month, freeze last month's jobs report from the snapshot this
  # run starts from (the last one published), before collection replaces it.
  # It ships as its own commit (publish_reports). A failed freeze leaves no
  # partial files and never fails the refresh; the freshness check reports
  # the missing edition.
  step "Freeze the monthly jobs edition"
  if [[ "$RUNNER" == cloud && -z "${REFRESH_GITHUB_TOKEN:-}" ]]; then
    # It ships as a commit on main; a server with no token leaves it to the Mac.
    echo "No REFRESH_GITHUB_TOKEN: the server does not freeze the edition."
  else
    pnpm --filter @buffalo/web jobs:edition:monthly || {
      echo "Monthly jobs edition failed; the refresh goes on without it."
      git checkout --quiet -- "${EDITION_PATHS[@]}" 2>/dev/null || true
      git clean -fdq -- "${EDITION_PATHS[@]}"
    }
  fi
  # Once a week, compare a sample of what the site shows right now with the
  # employers' live postings. It runs before collection, so it measures what
  # people were reading, not what this run just fetched. Nothing is published
  # when it fails, and the refresh goes on.
  step "Check this week's job accuracy"
  if [[ "$RUNNER" == cloud && -z "${REFRESH_GITHUB_TOKEN:-}" ]]; then
    echo "No REFRESH_GITHUB_TOKEN: the server does not publish the accuracy check."
  else
    pnpm --filter @buffalo/web jobs:audit --weekly || {
      echo "The accuracy check failed; the refresh goes on without it."
      git checkout --quiet -- "$ACCURACY_HISTORY"
      git clean -fdq -- "${ACCURACY_HISTORY%history.json}"*
    }
  fi
  step "Check page freshness"
  pnpm --filter @buffalo/web run seo:freshness ||
    echo "The freshness check found stale or missing pages (above); the refresh goes on."

  step "Refresh jobs"
  JOBS=success
  # shellcheck disable=SC2086
  run_source jobs pnpm --filter @buffalo/web jobs:refresh $ACCEPT_GROWTH $ACCEPT_DROP || JOBS=failure
  step "Refresh events"
  EVENTS=success
  run_source events pnpm --filter @buffalo/web events:refresh || EVENTS=failure
  if [[ "${PUBLIC_RECORDS_REFRESH:-}" == 1 ]]; then
    step "Refresh public records"
    PUBLIC_RECORDS=success
    pnpm --filter @buffalo/web records:refresh || {
      PUBLIC_RECORDS=failure
      echo "Public records refresh failed or held a source; the last good file stays."
    }
  fi

  validate_snapshots

  step "Triage sources"
  if pnpm --filter @buffalo/web data:triage; then
    local report=apps/web/artifacts/data-triage.json
    if [[ -f "$report" && "$(jq '.attentionCount' "$report")" -gt 0 ]] && command -v gh >/dev/null 2>&1; then
      local issue
      issue="$(gh issue list --label data-triage --state open --json number --jq '.[0].number' 2>/dev/null || true)"
      if [[ -n "$issue" ]]; then
        gh issue edit "$issue" --body-file apps/web/artifacts/data-triage.md || true
      else
        gh issue create --title "Data sources need attention" --label data-triage \
          --body-file apps/web/artifacts/data-triage.md || true
      fi
    fi
  fi
  if [[ -n "${REFRESH_ARTIFACT_DIR:-}" ]]; then
    cp apps/web/artifacts/*.json apps/web/artifacts/*.md "$REFRESH_ARTIFACT_DIR/" 2>/dev/null || true
  fi

  publish_reports
  if [[ "$SNAPSHOT_MODE" == storage ]]; then
    publish_to_store
  else
    commit_snapshots
  fi

  if [[ "$CHANGED" == 1 && "$PUSH" == 1 ]]; then
    wait_for_production
  fi

  if [[ "$PUBLIC" == success ]]; then
    send_digests
  fi

  if [[ "$PUBLIC" == success ]]; then
    # Only once the new pages are live, or crawlers fetch the old ones. The
    # base is what production served before: HEAD~1 before this data commit,
    # or the store version this run replaced. Never fails the refresh.
    step "Notify search engines"
    local notify_base="--base=HEAD~1"
    [[ "$SNAPSHOT_MODE" == storage ]] && notify_base="--base-dir=$BASE_DIR"
    pnpm --filter @buffalo/web search:notify "$notify_base" ||
      echo "Search engine notification failed; the sitemap still lists every page."
  fi

  step "Summarize search demand"
  pnpm --filter @buffalo/web data:demand || true

  SUMMARY="jobs $JOBS, events $EVENTS, tests $TESTS, changed $CHANGED, live $PUBLIC, digests $DIGESTS"
  [[ "$PUBLIC_RECORDS" != skipped ]] && SUMMARY="$SUMMARY, public records $PUBLIC_RECORDS"
  local unread
  unread="$(node "$REPO_ROOT/scripts/unread-sources.mjs" "$REPO_ROOT/apps/web/src/data/jobs-snapshot.json")"
  WALLED="${unread%%$'\t'*}"
  [[ -n "${unread#*$'\t'}" ]] && SUMMARY="$SUMMARY, ${unread#*$'\t'}"
  step "Done: $SUMMARY"
  if [[ "$JOBS" == failure || "$EVENTS" == failure || "$PUBLIC" == failure ||
    "$DIGESTS" == failure ]]; then
    exit 1
  fi
}

# Records what changed, then refuses a snapshot that fails a test or a check.
validate_snapshots() {
  step "Record changes and validate"
  if [[ "$SNAPSHOT_MODE" == storage ]]; then
    pnpm --filter @buffalo/web data:changes "--base-dir=$BASE_DIR"
  else
    pnpm --filter @buffalo/web data:changes
  fi
  pnpm --filter @buffalo/web jobs:redirects
  # Like jobs:eval and the typechecks below, failing unit tests stop the
  # publish: production keeps the last published snapshots and the alert
  # email carries the test output.
  TESTS=success
  # Tests run with no cloud identity: with the server's, the route tests wait on
  # Cloud Storage until they time out. They read src/data, today's files.
  local test_env=()
  [[ "${RUNNER:-}" == cloud ]] && test_env=(env -u FIREBASE_ADMIN_ADC SNAPSHOT_SOURCE=bundled)
  if ! run_tests ${test_env[@]+"${test_env[@]}"} pnpm --filter @buffalo/web exec vitest run job events changes; then
    TESTS=failure
    SUMMARY="unit tests failed on today's data; nothing published"
    exit 1
  fi
  pnpm --filter @buffalo/web jobs:eval
  pnpm --filter @buffalo/web typecheck
  pnpm --filter @buffalo/web typecheck:scripts
}

# The server's trial run: everything that reads and checks, nothing that
# publishes, records a run or mails anyone outside ADMIN_EMAILS.
shadow_refresh() {
  if [[ "$SNAPSHOT_MODE" != storage ]]; then
    SUMMARY="shadow mode needs SNAPSHOT_SOURCE=storage"
    echo "$SUMMARY"
    exit 1
  fi
  step "Pull the published snapshots"
  pull_published_snapshots
  step "Refresh jobs (shadow)"
  JOBS=success
  # REFRESH_SHADOW_SOURCES (comma-separated) tries a few sources first.
  run_source jobs pnpm --filter @buffalo/web jobs:refresh \
    ${REFRESH_SHADOW_SOURCES:+"--source=$REFRESH_SHADOW_SOURCES"} || JOBS=failure
  step "Refresh events (shadow)"
  EVENTS=success
  run_source events pnpm --filter @buffalo/web events:refresh || EVENTS=failure
  step "Compare with what is published"
  pnpm --filter @buffalo/web refresh:cloud compare "--run-id=$RUN_ID" "--base-dir=$BASE_DIR" \
    ${REFRESH_STORE_DIR:+"--store-dir=$REFRESH_STORE_DIR"}
  validate_snapshots
  SUMMARY="shadow: jobs $JOBS, events $EVENTS, tests $TESTS, nothing published"
  step "Done: $SUMMARY"
  [[ "$JOBS" == success && "$EVENTS" == success ]] || exit 1
}

# Asked right before anything is published: a run whose lease ran out may be
# overlapping the other runner, so it publishes nothing.
require_lease() {
  [[ "${ACQUIRED:-0}" == 1 ]] || return 0
  run_bookkeeping check "--runner=$RUNNER" "--run-id=$RUN_ID" && return 0
  SUMMARY="lost the refresh lease; nothing more published"
  exit 1
}

# Pulls the live store version into BASE_DIR. Cloud Storage fails for reasons
# that pass on their own (network, a 5xx, billing briefly disabled), so it
# tries PULL_ATTEMPTS times with doubling waits before stopping the run with a
# summary that names the cause. Without the pull there is no base to advance
# the first-seen ledger from, so the run can't go on.
pull_published_snapshots() {
  local attempts="${PULL_ATTEMPTS:-4}" wait="${PULL_RETRY_SECONDS:-60}"
  local attempt output="" status
  for ((attempt = 1; attempt <= attempts; attempt++)); do
    rm -rf "$BASE_DIR"
    status=0
    output="$(snapshots pull "--base-dir=$BASE_DIR" 2>&1)" || status=$?
    echo "$output"
    [[ "$status" == 0 ]] && return 0
    if ((attempt < attempts)); then
      echo "Pull attempt $attempt of $attempts failed ($(pull_failure_cause "$output")); retrying in ${wait}s."
      sleep "$wait"
      wait=$((wait * 2))
    fi
  done
  SUMMARY="could not pull the published snapshots after $attempts attempts: $(pull_failure_cause "$output")"
  echo "$SUMMARY"
  return 1
}

# One line naming why a snapshot store call failed, from its output.
pull_failure_cause() {
  local out
  out="$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]')"
  case "$out" in
    *billing*)
      echo "Google Cloud billing for the project is disabled; re-enable it in the Cloud console, then run the refresh by hand" ;;
    *invalid_grant* | *"reauth"* | *"could not load the default credentials"* | *unauthenticated* | *"401"*)
      echo "the runner's Google credentials are missing or expired; run gcloud auth application-default login" ;;
    *permission* | *forbidden* | *"403"*)
      echo "the runner's Google account lacks access to the snapshot bucket" ;;
    *enotfound* | *eai_again* | *econnreset* | *etimedout* | *econnrefused* | *"socket hang up"* | *network*)
      echo "network error reaching Cloud Storage" ;;
    *"no live"* | *"not found"* | *"404"*)
      echo "the store has no live snapshot version" ;;
    *)
      echo "$(printf '%s' "$1" | grep -v '^[[:space:]]*$' | tail -n 1 | cut -c1-200)" ;;
  esac
}

# Saved-search digests link to the new pages, so they go out only once
# production serves them. A failed send or record fails the run (the alert
# email carries it) without stopping the steps after it; a rerun sends under
# the same idempotency keys, so nobody gets the same digest twice.
send_digests() {
  if [[ "${RUNNER:-}" == cloud && "${REFRESH_DIGESTS:-}" != 1 ]]; then
    echo "REFRESH_DIGESTS is not 1: the server sends no saved-search digests."
    return 0
  fi
  step "Send saved-search digests"
  export NEXT_PUBLIC_SITE_URL="$SITE"
  local args=()
  if [[ -z "${UNSUBSCRIBE_SECRET:-}" ]] ||
    [[ -z "${RESEND_API_KEY:-}" && (-z "${SMTP_USER:-}" || -z "${SMTP_PASS:-}") ]]; then
    echo "No mail credentials; rendering the digest without sending."
    args=(--dry-run)
  fi
  if pnpm --filter @buffalo/web alerts:digest ${args[@]+"${args[@]}"}; then
    DIGESTS=success
  else
    DIGESTS=failure
    echo "Saved-search digests failed (above); the run goes on and reports failure."
  fi
}

# Runs one source's refresh, keeping its own output for the failure record.
run_source() {
  local name="$1"
  shift
  if "$@" 2>&1 | tee "$SOURCE_LOG_DIR/$name.log"; then
    return 0
  fi
  FAILED_SOURCES="${FAILED_SOURCES:+$FAILED_SOURCES,}$name"
  return 1
}

# Runs the unit tests, keeping their output for the alert email when they fail.
run_tests() {
  if "$@" 2>&1 | tee "$SOURCE_LOG_DIR/tests.log"; then
    return 0
  fi
  TEST_FAILURE_FILE="$SOURCE_LOG_DIR/tests-failure.txt"
  tail -c 6000 "$SOURCE_LOG_DIR/tests.log" > "$TEST_FAILURE_FILE"
  echo "Unit tests failed on today's data (above); nothing is published and the alert email carries the output."
  return 1
}

# Waits up to 30 minutes (PUBLIC_WAIT_ATTEMPTS x PUBLIC_WAIT_SECONDS) for
# production to serve what this run published: the new jobs snapshot if jobs
# refreshed (/api/jobs coverage), the new events snapshot if events refreshed
# (/events dateModified) and, after a deploy, the deployed commit
# (/api/health). A source that failed published nothing new, so it isn't
# waited on. Never served means the build failed and production kept the
# previous rollout.
wait_for_production() {
  step "Wait for production to serve the new snapshot"
  local attempts="${PUBLIC_WAIT_ATTEMPTS:-90}" wait="${PUBLIC_WAIT_SECONDS:-20}"
  local jobs_expected="" events_expected="" jobs_seen="" events_seen="" sha_seen="" attempt
  [[ "$JOBS" == success ]] &&
    jobs_expected="$(jq -r '.generatedAt' apps/web/src/data/jobs-snapshot.json)"
  [[ "$EVENTS" == success ]] &&
    events_expected="$(jq -r '.generatedAt' apps/web/src/data/buffalo-events.json)"
  PUBLIC=failure
  for ((attempt = 1; attempt <= attempts; attempt++)); do
    if [[ -n "$jobs_expected" ]]; then
      jobs_seen="$(curl -fsS --max-time 15 "$SITE/api/jobs?limit=1&at=$(date +%s)" |
        jq -r '.coverage.snapshotGeneratedAt // empty' || true)"
    fi
    if [[ -n "$events_expected" ]]; then
      events_seen="$(curl -fsS --max-time 15 "$SITE/events?at=$(date +%s)" |
        grep -o '"dateModified":"[^"]*"' | head -n 1 | cut -d '"' -f 4 || true)"
    fi
    if [[ -n "$DEPLOYED_SHA" ]]; then
      sha_seen="$(curl -fsS --max-time 15 "$SITE/api/health?at=$(date +%s)" |
        jq -r '.sha // empty' || true)"
    fi
    if [[ "$jobs_seen" == "$jobs_expected" && "$events_seen" == "$events_expected" &&
      "$sha_seen" == "$DEPLOYED_SHA" ]]; then
      PUBLIC=success
      break
    fi
    ((attempt < attempts)) && sleep "$wait"
  done
  [[ -n "$jobs_expected" ]] && echo "Jobs: expected $jobs_expected; production serves ${jobs_seen:-nothing}"
  [[ -n "$events_expected" ]] && echo "Events: expected $events_expected; production serves ${events_seen:-nothing}"
  [[ -n "$DEPLOYED_SHA" ]] && echo "Commit: expected $DEPLOYED_SHA; production serves ${sha_seen:-nothing}"
  return 0
}

# Writes the last lines of each failed source's output to a file; prints its path.
failure_detail() {
  local name file="$SOURCE_LOG_DIR/failure-detail.txt"
  : > "$file"
  for name in ${FAILED_SOURCES//,/ }; do
    printf '== %s refresh output (last lines)\n' "$name" >> "$file"
    tail -c 3000 "$SOURCE_LOG_DIR/$name.log" >> "$file" 2>/dev/null || true
    printf '\n' >> "$file"
  done
  echo "$file"
}

# A new monthly jobs edition or weekly accuracy check is code the site builds
# from, not a snapshot, so in either mode it ships as its own commit on main;
# App Hosting deploys it. Runs after validation, so it passed the typecheck and
# report tests.
publish_reports() {
  if [[ -z "$(git status --porcelain -- "${EDITION_PATHS[@]}")" ]]; then
    return 0
  fi
  step "Publish the new reports"
  if [[ "$PUSH" != 1 ]]; then
    echo "--no-push: the new reports stay in the working tree."
    return 0
  fi
  require_lease
  git add -- "${EDITION_PATHS[@]}"
  local unexpected
  unexpected="$(git diff --cached --name-only | grep -vE '^apps/web/(src/data/reports/(jobs-[0-9]{4}-[0-9]{2}\.json|jobs-accuracy-([0-9]{4}-W[0-9]{2}|history)\.json|jobsEdition(Files|Index)\.ts)|public/reports/buffalo-jobs-[a-z]+-[0-9]{4}\.csv)$' || true)"
  if [[ -n "$unexpected" ]]; then
    echo "Not publishing the reports; unexpected paths are staged:"
    echo "$unexpected"
    git reset --quiet -- "${EDITION_PATHS[@]}"
    return 0
  fi
  local message="feat(reports): publish the monthly Buffalo jobs edition"
  if ! git diff --cached --name-only | grep -qE '/reports/jobs-[0-9]{4}-[0-9]{2}\.json$'; then
    message="chore(reports): publish this week's job accuracy check"
  fi
  git commit --quiet --no-verify -m "$message"
  # The refreshed snapshots are still uncommitted here; carry them across.
  fetch_main
  git rebase --quiet --autostash origin/main
  git push --quiet --no-verify origin HEAD:main
}

# Bundled mode: commit the six files and push them; the push deploys them.
commit_snapshots() {
  step "Commit validated snapshots"
  local published=() snapshot_path
  while IFS= read -r snapshot_path; do
    published+=("$snapshot_path")
  done < <(node scripts/snapshot-files.mjs)
  git add -- "${published[@]}"
  if git diff --cached --quiet; then
    echo "The validated snapshots are unchanged."
  else
    local unexpected
    unexpected="$(git diff --cached --name-only | grep -vxF "${published[@]/#/-e}" || true)"
    if [[ -n "$unexpected" ]]; then
      echo "Refusing to commit unexpected generated paths:"
      echo "$unexpected"
      SUMMARY="unexpected generated files"
      exit 1
    fi
    # Validation already ran above, so skip the repository-wide hooks.
    git commit --quiet --no-verify -m "chore(data): refresh jobs and events snapshots"
    CHANGED=1
    if [[ "$PUSH" == 1 ]]; then
      # Drop generated files we don't publish, then replay the data commit on
      # the latest main; the snapshot files are ours alone.
      git reset --quiet --hard HEAD
      fetch_main
      git rebase --quiet origin/main
      git push --quiet --no-verify origin HEAD:main
    fi
  fi
}

# Storage mode: publish a store version (schema, rollback and checksum gates
# in apps/web/src/composition/publicReadsSnapshots.ts), then build main to pull it.
publish_to_store() {
  if [[ "$PUSH" != 1 ]]; then
    echo "--no-push: validated, not published to the snapshot store."
    return 0
  fi
  step "Publish validated snapshots to the store"
  require_lease
  # Optional public records first, so the deploy below builds with them.
  local records_changed=0 records_output=""
  if [[ "${PUBLIC_RECORDS_REFRESH:-}" == 1 ]]; then
    records_output="$(snapshots publish-optional --name=publicRecords "--run-id=$RUN_ID")" ||
      records_output="Public records not published (above); the live copy stays."
    echo "$records_output"
    [[ "$records_output" == "Published optional"* ]] && records_changed=1
  fi
  local output
  output="$(snapshots publish "--run-id=$RUN_ID")"
  echo "$output"
  if [[ "$output" == Published* ]]; then
    CHANGED=1
    revalidate_live_events
  fi
  if [[ "$output" == Published* || "$records_changed" == 1 ]]; then
    step "Deploy the new snapshot"
    deploy_snapshot
  fi
}

# Builds main again so the build bakes in the new store version. The backend
# has no connected repository, so this uploads the checkout, which
# refresh_main reset to origin/main (firebase.json "apphosting" names the
# root; .gitignore keeps the rest out). Runs with the runner's Firebase login.
# Output stays in the log so a failed rollout says why. .build-sha names the
# commit for /api/health and the deploy-lag alarm (next.config.mjs); it must
# stay out of .gitignore, which the upload honors.
deploy_snapshot() {
  DEPLOYED_SHA="$(git -C "$REPO_ROOT" rev-parse HEAD)"
  if [[ "${RUNNER:-}" == cloud ]]; then
    rollout_from_github
    return
  fi
  # App Hosting runs one rollout at a time and answers 409 while a merge's
  # rollout is still going, which stopped the refresh on 12/21 and 1/1. The
  # snapshot is already published, so wait for the other rollout and try again.
  local attempt
  for attempt in 1 2 3 4; do
    if (cd "$REPO_ROOT" && git rev-parse HEAD > .build-sha &&
      npx -y firebase-tools@15.37.0 deploy \
        --only "apphosting:$APPHOSTING_BACKEND" \
        --project buffalo-projects-4ca32 --non-interactive --force;
      status=$?; rm -f .build-sha; exit $status); then
      return 0
    fi
    [[ "$attempt" == 4 ]] && break
    echo "Deploy attempt $attempt failed; trying again in ${DEPLOY_RETRY_WAIT:-300}s."
    sleep "${DEPLOY_RETRY_WAIT:-300}"
  done
  return 1
}

# A server has no Firebase login to upload source with. It asks App Hosting to
# build main's commit from GitHub, as deploy.yml does, with its own identity.
rollout_from_github() {
  local token
  token="$(curl -fsS --max-time 10 -H "Metadata-Flavor: Google" \
    "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token" |
    jq -r .access_token)"
  GCP_ACCESS_TOKEN="$token" node "$REPO_ROOT/scripts/verify-live.mjs" --create "$DEPLOYED_SHA"
}

# Events read the store at request time (apps/web/src/events/syncLiveEvents.ts), so
# they go live as soon as the cache tag drops, before the deploy finishes.
# Without CRON_SECRET the hourly cache window still picks them up.
revalidate_live_events() {
  if [[ -z "${CRON_SECRET:-}" ]]; then
    echo "CRON_SECRET not set: events go live within the hour, not now."
    return 0
  fi
  step "Put the new events live"
  # The secret goes through a file descriptor, never the process list.
  curl -fsS --max-time 30 -X POST \
    -H @<(printf 'Authorization: Bearer %s\n' "$CRON_SECRET") \
    "$SITE/api/snapshots/revalidate" >/dev/null ||
    echo "Revalidate failed; events go live within the hour."
}

# REFRESH_STORE_DIR stands a folder in for the bucket, to rehearse with no
# cloud. Only shadow mode honors it.
snapshots() {
  local store=()
  if [[ "${SHADOW:-0}" == 1 && -n "${REFRESH_STORE_DIR:-}" && "$1" != mode ]]; then
    store=("--store-dir=$REFRESH_STORE_DIR")
  fi
  (cd "$REPO_ROOT/apps/web" && ./node_modules/.bin/tsx scripts/snapshots.ts "$@" ${store[@]+"${store[@]}"})
}

step() { printf '\n== %s (%s)\n' "$1" "$(date +%H:%M:%S)"; }

# A banner on the Mac; does nothing elsewhere. The message goes in as an
# argument, so quotes in a summary can't break the script.
notify() {
  command -v osascript >/dev/null 2>&1 || return 0
  osascript - "$1" >/dev/null 2>&1 <<'APPLESCRIPT' || true
on run argv
  display notification (item 1 of argv) with title "Buffalo Projects refresh"
end run
APPLESCRIPT
}

# A run that needs a person: a banner fades, so the Mac also gets an alert
# that stays until dismissed (gives up after 20 hours, before the next run)
# and a line in refresh-status.log. Without mail on the Mac, this is the alert.
notify_attention() {
  notify "$1"
  command -v osascript >/dev/null 2>&1 || return 0
  local status_log="$HOME/Library/Logs/buffalo-projects/refresh-status.log"
  mkdir -p "$(dirname "$status_log")" 2>/dev/null &&
    printf '%s %s\n' "$(date '+%Y-%m-%d %H:%M')" "$1" >> "$status_log"
  osascript - "$1" >/dev/null 2>&1 <<'APPLESCRIPT' &
on run argv
  display alert "Buffalo Projects refresh needs you" message (item 1 of argv) as critical giving up after 72000
end run
APPLESCRIPT
  disown 2>/dev/null || true
}

fetch_main() {
  git fetch --quiet --depth 50 origin "+refs/heads/main:refs/remotes/origin/main"
}

# The run bookkeeping CLI; called directly so its stand-down exit code survives.
run_bookkeeping() {
  (cd "$REPO_ROOT/apps/web" && ./node_modules/.bin/tsx scripts/refresh-run.ts "$@")
}

on_exit() {
  local code=$?
  trap - EXIT
  set +e
  if [[ "$code" != 0 && -z "$SUMMARY" ]]; then
    SUMMARY="stopped with exit $code; jobs $JOBS, events $EVENTS, tests $TESTS, changed $CHANGED, live $PUBLIC, digests $DIGESTS"
  fi
  if [[ "$ACQUIRED" == 1 ]]; then
    local status=success
    [[ "$code" != 0 ]] && status=failure
    local unpublished=""
    [[ "$PUSH" == 0 ]] && unpublished="--unpublished"
    local failed=()
    if [[ -n "$FAILED_SOURCES" ]]; then
      failed=("--failed-sources=$FAILED_SOURCES" "--failure-detail=$(failure_detail)")
      [[ "$CHANGED" == 1 && "$PUSH" == 1 ]] && failed+=("--published-others")
    fi
    [[ -n "$TEST_FAILURE_FILE" && -f "$TEST_FAILURE_FILE" ]] &&
      failed+=("--test-failure=$TEST_FAILURE_FILE")
    run_bookkeeping finish "--runner=$RUNNER" "--run-id=$RUN_ID" "--status=$status" \
      "--summary=$SUMMARY" "--log=$REFRESH_LOG_FILE" $unpublished ${failed[@]+"${failed[@]}"} ||
      echo "Could not record the run; the lease expires on its own."
  fi
  [[ -n "${SOURCE_LOG_DIR:-}" ]] && rm -rf "$SOURCE_LOG_DIR"
  # The lease holder's failures are mailed by finish above; a shadow run, or
  # one that died before the lease, has no run record to mail from.
  if [[ "$code" != 0 && "$RUNNER" == cloud && "$ACQUIRED" == 0 ]]; then
    (cd "$REPO_ROOT/apps/web" && pnpm refresh:cloud alert "--run-id=$RUN_ID" \
      "--summary=$SUMMARY" "--log=$REFRESH_LOG_FILE") ||
      echo "Could not email the failure."
  fi
  if [[ "$code" != 0 ]]; then
    notify_attention "Refresh needs attention: $SUMMARY. Log: $REFRESH_LOG_FILE"
  elif [[ "${WALLED:-0}" != 0 ]]; then
    notify_attention "Refresh published, but $WALLED job sources answer with a bot challenge and aren't listed: $SUMMARY. See data-triage.md."
  elif [[ "$SUMMARY" != "stood down" ]]; then
    notify "Refresh done: $SUMMARY"
  fi
  exit "$code"
}

# Tests source the helpers without running a refresh.
if [[ "${REFRESH_DATA_LIBRARY_ONLY:-}" == 1 ]]; then return 0 2>/dev/null || exit 0; fi
refresh_main "$@"; exit $?
