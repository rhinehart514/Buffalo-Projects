#!/usr/bin/env bash
# The server refresh: a Cloud Run job's command (deploy/refresh/Dockerfile,
# docs/operations.md#server-refresh). The refresh itself is
# scripts/refresh-data.sh; this checks out main in the image's own checkout and
# keeps the extraction cache between runs.
#
# REFRESH_MODE is the one switch: "live" publishes; anything else, unset
# included, is shadow mode, which publishes nothing.
set -euo pipefail

# A function, because the checkout below may rewrite this very file.
cloud_main() {
  local workdir="${BUFFALO_REFRESH_DIR:-/srv/refresh}"
  cd "$workdir"
  git fetch --quiet --depth 50 origin "+refs/heads/main:refs/remotes/origin/main"
  git checkout --quiet --force -B main origin/main

  local mode=(--shadow)
  [[ "${REFRESH_MODE:-}" == live ]] && mode=()
  if [[ "${REFRESH_MODE:-}" == live && -n "${REFRESH_STORE_DIR:-}" ]]; then
    echo "REFRESH_STORE_DIR is for rehearsals; unset it to run live." >&2
    exit 2
  fi
  echo "Refresh mode: ${REFRESH_MODE:-shadow}"

  corepack enable >/dev/null 2>&1 || true
  pnpm install --frozen-lockfile --silent
  pnpm -r --filter "./packages/**" build
  # A missing cache only costs money, so it never stops the run.
  local store=()
  [[ -n "${REFRESH_STORE_DIR:-}" ]] && store=("--store-dir=$REFRESH_STORE_DIR")
  pnpm --filter @buffalo/web refresh:cloud pull-cache ${store[@]+"${store[@]}"} ||
    echo "Could not restore the extraction cache; this run pays for every read."

  local status=0
  bash scripts/refresh-data.sh --runner=cloud ${mode[@]+"${mode[@]}"} "$@" || status=$?
  # Saved after a failure too: the decisions already paid for are still good.
  pnpm --filter @buffalo/web refresh:cloud push-cache ${store[@]+"${store[@]}"} ||
    echo "Could not save the extraction cache."
  exit "$status"
}

cloud_main "$@"
