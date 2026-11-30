#!/usr/bin/env bash
# The daily jobs and events refresh. One entry for both runners:
#   mac      scripts/refresh-data-local.sh (launchd) checks out main and runs this
#   sandbox  /api/cron/refresh starts a Vercel Sandbox on main and runs this
#
# Run it from the root of a checkout it may reset: it moves to the latest main,
# refreshes the snapshots, validates them, publishes the six files, waits
# until the public API serves the new snapshot, sends saved-search digests,
# notifies search engines and summarizes search demand.
#
# Publishing depends on SNAPSHOT_SOURCE (apps/web/src/composition/publicReadsSnapshots.ts):
#   bundled (default)  commit the six files, rebase and push to main; Vercel
#                      deploys main.
#   storage            pull the live store version first (the first-seen
#                      ledger and job history are state the refresh advances),
#                      publish a new store version, then call the Vercel
#                      deploy hook; the build pulls that version. No commit.
#
# Guards (apps/web/src/ops/refreshRunner.ts): REFRESH_RUNNER must name this
# runner, a Firestore lease stops overlapping runs, and a runner that the
# production cron didn't schedule stands down. Each run writes
# refreshRuns/<run id> and emails ADMIN_EMAILS when it fails.
#
# Environment: TYPESAFE_API_KEY, FIREBASE_SERVICE_ACCOUNT_BASE64 (refresh);
# UNSUBSCRIBE_SECRET with RESEND_API_KEY/RESEND_FROM or SMTP_* as the fallback,
# ADMIN_EMAILS (mail); GOOGLE_INDEXING_SERVICE_
# ACCOUNT_BASE64, INDEXNOW_KEY (search engines); REFRESH_GITHUB_TOKEN (push
# from a machine without git credentials); REFRESH_CALLBACK_URL and
# REFRESH_CALLBACK_TOKEN (sandbox only: ask production to stop the VM);
# SNAPSHOT_SOURCE=storage with APPHOSTING_BACKEND or VERCEL_DEPLOY_HOOK_URL (and optionally
# SNAPSHOT_BUCKET, SNAPSHOT_PREFIX) to publish through the snapshot store.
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
# Usage: scripts/refresh-data.sh --runner=mac|sandbox [--accept-growth] [--accept-drop] [--no-push] [--force]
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
  for arg in "$@"; do
    case "$arg" in
      --runner=*) RUNNER="${arg#--runner=}" ;;
      --accept-growth) ACCEPT_GROWTH="--accept-growth" ;;
      --accept-drop) ACCEPT_DROP="--accept-drop" ;;
      --no-push) PUSH=0 ;;
      --force) FORCE="--force" ;;
      *) echo "Unknown argument: $arg" >&2; exit 2 ;;
    esac
  done
  if [[ "$RUNNER" != mac && "$RUNNER" != sandbox ]]; then
    echo "--runner=mac or --runner=sandbox is required" >&2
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
  CHANGED=0
  FAILED_SOURCES=""
  TESTS=skipped
  TEST_FAILURE_FILE=""
  PUBLIC_RECORDS=skipped
  # Job sources behind a bot challenge after the run; any one needs a person.
  WALLED=0
  SOURCE_LOG_DIR="$(mktemp -d "${TMPDIR:-/tmp}/refresh-sources-XXXXXX")"
  SNAPSHOT_MODE=bundled
  BASE_DIR="$REPO_ROOT/apps/web/.cache/snapshot-base"
  # Where a monthly jobs edition writes: its JSON, the generated registries,
  # and its CSV (apps/web/scripts/monthly-jobs-edition.ts).
  EDITION_PATHS=(apps/web/src/data/reports apps/web/public/reports)
  trap on_exit EXIT

  if [[ "$RUNNER" == sandbox ]]; then
    step "Prepare the sandbox"
    ensure_tool jq
    if ! command -v pnpm >/dev/null 2>&1; then
      sudo -n corepack enable >/dev/null 2>&1 || sudo -n npm install -g --silent pnpm@10
    fi
  fi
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
  if [[ "$SNAPSHOT_MODE" == storage && "$PUSH" == 1 &&
    -z "${APPHOSTING_BACKEND:-}" && -z "${VERCEL_DEPLOY_HOOK_URL:-}" ]]; then
    echo "SNAPSHOT_SOURCE=storage deploys through APPHOSTING_BACKEND or VERCEL_DEPLOY_HOOK_URL; neither is set."
    SUMMARY="missing APPHOSTING_BACKEND"
    exit 1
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
    rm -rf "$BASE_DIR"
    snapshots pull "--base-dir=$BASE_DIR"
    if [[ "${PUBLIC_RECORDS_REFRESH:-}" == 1 ]]; then
      # The ledger it advances is the published one; none yet keeps the checkout's.
      snapshots pull-optional --name=publicRecords "--base-dir=$BASE_DIR" ||
        echo "Could not pull the published public records; folding into the checkout's copy."
    fi
  fi

  # Early each month, freeze last month's jobs report from the snapshot this
  # run starts from (the last one published), before collection replaces it.
  # It ships as its own commit (publish_edition). A failed freeze leaves no
  # partial files and never fails the refresh; the freshness check reports
  # the missing edition.
  step "Freeze the monthly jobs edition"
  pnpm --filter @buffalo/web jobs:edition:monthly || {
    echo "Monthly jobs edition failed; the refresh goes on without it."
    git checkout --quiet -- "${EDITION_PATHS[@]}" 2>/dev/null || true
    git clean -fdq -- "${EDITION_PATHS[@]}"
  }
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

  step "Record changes and validate"
  if [[ "$SNAPSHOT_MODE" == storage ]]; then
    pnpm --filter @buffalo/web data:changes "--base-dir=$BASE_DIR"
  else
    pnpm --filter @buffalo/web data:changes
  fi
  pnpm --filter @buffalo/web jobs:redirects
  # Main already passed these tests, so a failure here means a test leans on
  # a fact of today's snapshot. It warns and emails instead of holding the
  # day's data back; jobs:eval and the typechecks below still block.
  TESTS=success
  run_tests pnpm --filter @buffalo/web exec vitest run job events changes || TESTS=failure
  pnpm --filter @buffalo/web jobs:eval
  pnpm --filter @buffalo/web typecheck
  pnpm --filter @buffalo/web typecheck:jobs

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

  publish_edition
  if [[ "$SNAPSHOT_MODE" == storage ]]; then
    publish_to_store
  else
    commit_snapshots
  fi

  if [[ "$CHANGED" == 1 && "$PUSH" == 1 ]]; then
    step "Wait for Vercel to serve the new snapshot"
    local expected api=""
    expected="$(jq -r '.generatedAt' apps/web/src/data/jobs-snapshot.json)"
    PUBLIC=failure
    # Up to 30 minutes: Vercel builds through scripts/vercel-build.mjs, and a
    # build that can't skip the tests takes ~15. Never served means the build
    # failed and production kept the previous deployment.
    for _ in $(seq 1 90); do
      api="$(curl -fsS --max-time 15 "$SITE/api/jobs?limit=1" | jq -r '.coverage.snapshotGeneratedAt // empty' || true)"
      if [[ "$api" == "$expected" ]]; then
        PUBLIC=success
        break
      fi
      sleep 20
    done
    echo "Expected $expected; public API serves ${api:-nothing}"

    step "Send saved-search digests"
    export NEXT_PUBLIC_SITE_URL="$SITE"
    if [[ -n "${UNSUBSCRIBE_SECRET:-}" ]] &&
      [[ -n "${RESEND_API_KEY:-}" || (-n "${SMTP_USER:-}" && -n "${SMTP_PASS:-}") ]]; then
      pnpm --filter @buffalo/web alerts:digest || true
    else
      echo "No mail credentials; rendering the digest without sending."
      pnpm --filter @buffalo/web alerts:digest --dry-run || true
    fi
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

  SUMMARY="jobs $JOBS, events $EVENTS, tests $TESTS, changed $CHANGED, live $PUBLIC"
  [[ "$PUBLIC_RECORDS" != skipped ]] && SUMMARY="$SUMMARY, public records $PUBLIC_RECORDS"
  local unread
  unread="$(node "$REPO_ROOT/scripts/unread-sources.mjs" "$REPO_ROOT/apps/web/src/data/jobs-snapshot.json")"
  WALLED="${unread%%$'\t'*}"
  [[ -n "${unread#*$'\t'}" ]] && SUMMARY="$SUMMARY, ${unread#*$'\t'}"
  step "Done: $SUMMARY"
  if [[ "$JOBS" == failure || "$EVENTS" == failure || "$PUBLIC" == failure ]]; then
    exit 1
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

# Runs the unit tests, keeping their output when they fail; never stops the run.
run_tests() {
  if "$@" 2>&1 | tee "$SOURCE_LOG_DIR/tests.log"; then
    return 0
  fi
  TEST_FAILURE_FILE="$SOURCE_LOG_DIR/tests-failure.txt"
  tail -c 6000 "$SOURCE_LOG_DIR/tests.log" > "$TEST_FAILURE_FILE"
  echo "Unit tests failed on today's data (above); publishing goes on and the alert email carries the output."
  return 1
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

# A new monthly jobs edition is code the site builds from, not a snapshot, so
# in either mode it ships as its own commit on main; Vercel deploys it. Runs
# after validation, so the edition passed the typecheck and report tests.
publish_edition() {
  if [[ -z "$(git status --porcelain -- "${EDITION_PATHS[@]}")" ]]; then
    return 0
  fi
  step "Publish the monthly jobs edition"
  if [[ "$PUSH" != 1 ]]; then
    echo "--no-push: the new edition stays in the working tree."
    return 0
  fi
  git add -- "${EDITION_PATHS[@]}"
  local unexpected
  unexpected="$(git diff --cached --name-only | grep -vE '^apps/web/(src/data/reports/(jobs-[0-9]{4}-[0-9]{2}\.json|jobsEdition(Files|Index)\.ts)|public/reports/buffalo-jobs-[a-z]+-[0-9]{4}\.csv)$' || true)"
  if [[ -n "$unexpected" ]]; then
    echo "Not publishing the edition; unexpected paths are staged:"
    echo "$unexpected"
    git reset --quiet -- "${EDITION_PATHS[@]}"
    return 0
  fi
  git commit --quiet --no-verify -m "feat(reports): publish the monthly Buffalo jobs edition"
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

# Builds main again so the build bakes in the new store version. App Hosting
# rolls out with the runner's Google credentials (gcloud ADC); the Vercel hook
# stays while both hosts serve.
deploy_snapshot() {
  if [[ -n "${APPHOSTING_BACKEND:-}" ]]; then
    npx -y firebase-tools@15.37.0 apphosting:rollouts:create "$APPHOSTING_BACKEND" \
      --git-branch main --force \
      --project buffalo-projects-4ca32 >/dev/null
  fi
  if [[ -n "${VERCEL_DEPLOY_HOOK_URL:-}" ]]; then
    # The hook URL is a secret; never echo it.
    curl -fsS --max-time 30 -X POST "$VERCEL_DEPLOY_HOOK_URL" >/dev/null
  fi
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

snapshots() {
  (cd "$REPO_ROOT/apps/web" && ./node_modules/.bin/tsx scripts/snapshots.ts "$@")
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

ensure_tool() {
  command -v "$1" >/dev/null 2>&1 && return 0
  if command -v apt-get >/dev/null 2>&1; then
    sudo -n apt-get update -qq && sudo -n apt-get install -y -qq "$1"
  elif command -v dnf >/dev/null 2>&1; then
    sudo -n dnf install -y -q "$1"
  else
    echo "Missing $1 and no package manager to install it." >&2
    return 1
  fi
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
    SUMMARY="stopped with exit $code; jobs $JOBS, events $EVENTS, tests $TESTS, changed $CHANGED, live $PUBLIC"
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
  if [[ "$code" != 0 ]]; then
    notify_attention "Refresh needs attention: $SUMMARY. Log: $REFRESH_LOG_FILE"
  elif [[ "$TESTS" == failure ]]; then
    notify_attention "Refresh published, but unit tests failed on today's data: $SUMMARY. Log: $REFRESH_LOG_FILE"
  elif [[ "${WALLED:-0}" != 0 ]]; then
    notify_attention "Refresh published, but $WALLED job sources answer with a bot challenge and aren't listed: $SUMMARY. See data-triage.md."
  elif [[ "$SUMMARY" != "stood down" ]]; then
    notify "Refresh done: $SUMMARY"
  fi
  if [[ -n "${REFRESH_CALLBACK_URL:-}" && -n "${REFRESH_CALLBACK_TOKEN:-}" ]]; then
    # Last step: production stops this VM, so nothing after this runs.
    jq -cn --arg runId "$RUN_ID" --arg token "$REFRESH_CALLBACK_TOKEN" '{runId: $runId, token: $token}' |
      curl -fsS --max-time 30 -X POST -H 'Content-Type: application/json' --data-binary @- \
        "$REFRESH_CALLBACK_URL" >/dev/null ||
      echo "Stop callback failed; the sandbox stops at its session timeout."
  fi
  exit "$code"
}

# Tests source the helpers without running a refresh.
if [[ "${REFRESH_DATA_LIBRARY_ONLY:-}" == 1 ]]; then return 0 2>/dev/null || exit 0; fi
refresh_main "$@"; exit $?
