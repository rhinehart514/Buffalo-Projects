#!/usr/bin/env bash
# Daily jobs and events refresh on a maintainer's Mac (launchd, see
# scripts/install-refresh-schedule.sh). The refresh itself is
# scripts/refresh-data.sh; this wrapper only loads secrets, keeps logs, and
# prepares a private checkout so it never touches anyone's working tree. Logs go to ~/Library/Logs/buffalo-projects/.
#
# Secrets come from ~/.config/buffalo-projects/refresh.env (chmod 600):
#   TYPESAFE_API_KEY, FIREBASE_SERVICE_ACCOUNT_BASE64       (refresh, lease)
#   UNSUBSCRIBE_SECRET, RESEND_API_KEY, RESEND_FROM,         (alert emails;
#   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM,    SMTP is the fallback)
#   ADMIN_EMAILS                                            (failure alerts)
#   GOOGLE_INDEXING_SERVICE_ACCOUNT_BASE64, INDEXNOW_KEY    (search engines)
#   SNAPSHOT_SOURCE=storage, SNAPSHOT_BUCKET,                (publish through the
#   APPHOSTING_BACKEND                                        snapshot store)
# Without the mail variables the digest renders but nothing is sent; without a
# search-engine variable that engine is skipped.
#
# Usage: scripts/refresh-data-local.sh [--accept-growth] [--accept-drop] [--no-push] [--force]
# --accept-drop publishes source drops a person reviewed (see SOURCE_DROP_LIMITS).
set -euo pipefail

REPO_URL="${BUFFALO_REPO_URL:-https://github.com/rhinehart514/Buffalo-Projects.git}"
WORKDIR="${BUFFALO_REFRESH_DIR:-$HOME/.buffalo-projects/refresh}"
ENV_FILE="${BUFFALO_REFRESH_ENV:-$HOME/.config/buffalo-projects/refresh.env}"
LOG_DIR="$HOME/Library/Logs/buffalo-projects"
# Node comes from mise (the repo's pinned toolchain), not Homebrew: a Homebrew
# upgrade of simdjson broke node@24 on 2026-12-17 and the refresh died silently.
export PATH="$HOME/.local/share/mise/installs/node/24/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

mkdir -p "$LOG_DIR"
LOG="$LOG_DIR/refresh-$(date +%Y-%m-%d-%H%M).log"
exec > >(tee -a "$LOG") 2>&1

if ! node -v >/dev/null 2>&1; then
  echo "Node can't start ($(command -v node)); the refresh did not run."
  osascript -e 'display notification "Node cannot start; the refresh did not run" with title "Buffalo Projects refresh"' >/dev/null 2>&1 || true
  exit 1
fi

notify() {
  osascript -e "display notification \"$1\" with title \"Buffalo Projects refresh\"" >/dev/null 2>&1 || true
}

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
  # A value copied from a host's env download can be a redaction placeholder
  # like [SENSITIVE]; it looks set but fails every send. Say which ones, every run.
  redacted=$(grep -oE '^[A-Z0-9_]+=["'"'"']?\[(SENSITIVE|REDACTED|HIDDEN)\]' "$ENV_FILE" | cut -d= -f1 | tr '\n' ' ' || true)
  if [[ -n "$redacted" ]]; then
    echo "WARNING: $ENV_FILE holds placeholders, not values: $redacted"
    notify "Refresh env has placeholder values: $redacted"
  fi
else
  echo "Missing $ENV_FILE; the refresh needs TYPESAFE_API_KEY at minimum."
  notify "Refresh skipped: missing $ENV_FILE"
  exit 1
fi

# Check out main first so the entry script below is main's current version.
if [[ ! -d "$WORKDIR/.git" ]]; then
  git clone --quiet --depth 50 --branch main "$REPO_URL" "$WORKDIR"
fi
cd "$WORKDIR"
git fetch --quiet --depth 50 origin "+refs/heads/main:refs/remotes/origin/main"
# The last run leaves its rebuilt snapshots modified here (they publish through
# storage, not git). Force past them: a plain checkout aborts whenever main
# changed one of those files (11/5, job-redirects.json).
git checkout --quiet --force -B main origin/main
git reset --quiet --hard origin/main

REFRESH_LOG_FILE="$LOG" REFRESH_ARTIFACT_DIR="$LOG_DIR" \
  bash scripts/refresh-data.sh --runner=mac "$@"
