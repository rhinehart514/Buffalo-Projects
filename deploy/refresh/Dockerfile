# The server refresh (docs/operations.md#server-refresh). The image holds Node,
# a shallow checkout and its installed packages, so a run only fetches what
# changed on main: a Cloud Run job's disk is memory. No secrets and no source
# come from the build context; each run checks out the latest main.
# Keep the Node version equal to .nvmrc (scripts/refresh-cloud.test.mjs).
FROM node:24.18.0-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl git jq \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable \
  && mkdir -p /srv/refresh && chown node:node /srv/refresh

USER node
# For every step but the jobs refresh, which sets its own higher limit
# (apps/web/package.json); the job's memory follows that one
# (docs/operations.md#server-refresh).
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 NEXT_TELEMETRY_DISABLED=1 LEFTHOOK=0 \
  NODE_OPTIONS=--max-old-space-size=4096
ARG REPO_URL=https://github.com/rhinehart514/Buffalo-Projects.git
ARG REPO_REF=main
RUN git clone --quiet --depth 50 --branch "$REPO_REF" "$REPO_URL" /srv/refresh \
  && cd /srv/refresh \
  && pnpm install --frozen-lockfile --silent

WORKDIR /srv/refresh
# The first line makes the run start from main's script, not the image's.
CMD ["bash", "-c", "git fetch --quiet --depth 50 origin main && git checkout --quiet --force FETCH_HEAD && exec bash scripts/refresh-cloud.sh"]
