#!/usr/bin/env bash
# Daily jobs and events refresh, run on a maintainer's machine.
#
# It works in its own checkout so it never touches anyone's working tree:
# fetch main, refresh the snapshots, validate them, commit, and push. Vercel
# deploys main on push. Logs go to ~/Library/Logs/buffalo-projects/.
#
# Secrets come from ~/.config/buffalo-projects/refresh.env (chmod 600):
#   TYPESAFE_API_KEY, FIREBASE_SERVICE_ACCOUNT_BASE64       (refresh)
#   UNSUBSCRIBE_SECRET, RESEND_API_KEY, RESEND_FROM          (alert emails;
#   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM     SMTP is the fallback)
#   GOOGLE_INDEXING_SERVICE_ACCOUNT_BASE64, INDEXNOW_KEY    (search engines)
# Without the mail variables the digest renders but nothing is sent; without a
# search-engine variable that engine is skipped.
#
# Usage: scripts/refresh-data-local.sh [--accept-growth] [--accept-drop] [--no-push]
# --accept-drop publishes source drops a person reviewed (see SOURCE_DROP_LIMITS).
set -euo pipefail

ACCEPT_GROWTH=""
ACCEPT_DROP=""
PUSH=1
for arg in "$@"; do
  case "$arg" in
    --accept-growth) ACCEPT_GROWTH="--accept-growth" ;;
    --accept-drop) ACCEPT_DROP="--accept-drop" ;;
    --no-push) PUSH=0 ;;
    *) echo "Unknown argument: $arg" >&2; exit 2 ;;
  esac
done

REPO_URL="${BUFFALO_REPO_URL:-https://github.com/rhinehart514/Buffalo-Projects.git}"
WORKDIR="${BUFFALO_REFRESH_DIR:-$HOME/.buffalo-projects/refresh}"
ENV_FILE="${BUFFALO_REFRESH_ENV:-$HOME/.config/buffalo-projects/refresh.env}"
LOG_DIR="$HOME/Library/Logs/buffalo-projects"
SITE="https://buffaloprojects.com"
export PATH="/opt/homebrew/opt/node@24/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

mkdir -p "$LOG_DIR"
LOG="$LOG_DIR/refresh-$(date +%Y-%m-%d-%H%M).log"
exec > >(tee -a "$LOG") 2>&1

notify() {
  osascript -e "display notification \"$1\" with title \"Buffalo Projects refresh\"" >/dev/null 2>&1 || true
}
step() { printf '\n== %s (%s)\n' "$1" "$(date +%H:%M:%S)"; }

LOCK="$WORKDIR.lock"
if ! mkdir "$LOCK" 2>/dev/null; then
  echo "Another refresh is running ($LOCK). Exiting."
  exit 0
fi
trap 'rmdir "$LOCK"' EXIT

if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
else
  echo "Missing $ENV_FILE; the refresh needs TYPESAFE_API_KEY at minimum."
  notify "Refresh skipped: missing $ENV_FILE"
  exit 1
fi

step "Checkout main"
# Recent history is enough to rebase onto main; the full history is several GB.
if [[ ! -d "$WORKDIR/.git" ]]; then
  git clone --quiet --depth 50 --branch main "$REPO_URL" "$WORKDIR"
fi
cd "$WORKDIR"
git fetch --quiet --depth 50 origin main
git checkout --quiet -B main origin/main
git reset --quiet --hard origin/main
git clean -fdq -e apps/web/.cache -e node_modules

step "Install and build packages"
corepack enable >/dev/null 2>&1 || true
pnpm install --frozen-lockfile --silent
pnpm -r --filter "./packages/**" build

JOBS=success
EVENTS=success
step "Refresh jobs"
pnpm --filter @buffalo/web jobs:refresh $ACCEPT_GROWTH $ACCEPT_DROP || JOBS=failure
step "Refresh events"
pnpm --filter @buffalo/web events:refresh || EVENTS=failure

step "Record changes and validate"
pnpm --filter @buffalo/web data:changes
pnpm --filter @buffalo/web exec vitest run job events changes
pnpm --filter @buffalo/web jobs:eval
pnpm --filter @buffalo/web typecheck
pnpm --filter @buffalo/web typecheck:jobs

step "Triage sources"
if pnpm --filter @buffalo/web data:triage; then
  report=apps/web/artifacts/data-triage.json
  if [[ -f "$report" && "$(jq '.attentionCount' "$report")" -gt 0 ]]; then
    issue="$(gh issue list --label data-triage --state open --json number --jq '.[0].number' 2>/dev/null || true)"
    if [[ -n "$issue" ]]; then
      gh issue edit "$issue" --body-file apps/web/artifacts/data-triage.md || true
    else
      gh issue create --title "Data sources need attention" --label data-triage \
        --body-file apps/web/artifacts/data-triage.md || true
    fi
  fi
fi
cp apps/web/artifacts/*.json apps/web/artifacts/*.md "$LOG_DIR/" 2>/dev/null || true

step "Commit validated snapshots"
published=(
  apps/web/src/data/jobs-snapshot.json
  apps/web/src/data/job-descriptions.json
  apps/web/src/data/buffalo-events.json
  apps/web/src/data/first-seen.json
  apps/web/src/data/job-history.json
)
git add -- "${published[@]}"
CHANGED=0
if git diff --cached --quiet; then
  echo "The validated snapshots are unchanged."
else
  unexpected="$(git diff --cached --name-only | grep -vxF "${published[@]/#/-e}" || true)"
  if [[ -n "$unexpected" ]]; then
    echo "Refusing to commit unexpected generated paths:"
    echo "$unexpected"
    notify "Refresh stopped: unexpected generated files"
    exit 1
  fi
  # Validation already ran above, so skip the repository-wide hooks.
  git commit --quiet --no-verify -m "chore(data): refresh jobs and events snapshots"
  CHANGED=1
  if [[ "$PUSH" == 1 ]]; then
    # Drop generated files we don't publish, then replay the data commit on
    # the latest main; the snapshot files are ours alone.
    git reset --quiet --hard HEAD
    git fetch --quiet --depth 50 origin main
    git rebase --quiet origin/main
    git push --quiet --no-verify origin HEAD:main
  fi
fi

PUBLIC=skipped
if [[ "$CHANGED" == 1 && "$PUSH" == 1 ]]; then
  step "Wait for Vercel to serve the new snapshot"
  expected="$(jq -r '.generatedAt' apps/web/src/data/jobs-snapshot.json)"
  PUBLIC=failure
  for _ in $(seq 1 60); do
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
    echo "No mail credentials in $ENV_FILE; rendering the digest without sending."
    pnpm --filter @buffalo/web alerts:digest --dry-run || true
  fi
fi

if [[ "$PUBLIC" == success ]]; then
  # Only once the new pages are live, or crawlers fetch the old ones. HEAD~1
  # is what main served before this data commit. Never fails the refresh.
  step "Notify search engines"
  pnpm --filter @buffalo/web search:notify --base=HEAD~1 ||
    echo "Search engine notification failed; the sitemap still lists every page."
fi

step "Summarize search demand"
pnpm --filter @buffalo/web data:demand || true

summary="jobs $JOBS, events $EVENTS, changed $CHANGED, live $PUBLIC"
step "Done: $summary"
if [[ "$JOBS" == failure || "$EVENTS" == failure || "$PUBLIC" == failure ]]; then
  notify "Refresh needs attention: $summary. Log: $LOG"
  exit 1
fi
notify "Refresh done: $summary"
