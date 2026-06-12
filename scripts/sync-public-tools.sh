#!/usr/bin/env bash
#
# Vendor the public agent tools (MCP + CLI + the @buffalo/* source they need)
# from this private monorepo into the standalone public repo
# `buffalo-projects-tools`.
#
# The private monorepo stays the source of truth; this script re-vendors a
# self-contained copy that builds + publishes on its own. Re-run it whenever
# the tools or their shared packages change. All public-repo scaffolding
# (README, server.json, smithery.yaml, package.json) is generated here, so
# re-syncs are idempotent — nothing drifts.
#
# Usage:
#   scripts/sync-public-tools.sh [DEST_DIR]
# DEST_DIR defaults to ../buffalo-projects-tools (sibling of the monorepo).
set -euo pipefail

SRC="$(cd "$(dirname "$0")/.." && pwd)"
DEST="${1:-$(cd "$SRC/.." && pwd)/buffalo-projects-tools}"
REPO_SLUG="rhinehart514/buffalo-projects-tools"
REPO_URL="https://github.com/${REPO_SLUG}.git"
MCP_VERSION="$(node -p "require('$SRC/apps/mcp/package.json').version")"

echo "Vendoring public tools (mcp v$MCP_VERSION)"
echo "  from: $SRC"
echo "  to:   $DEST"

# Subset of the monorepo the public tools need. Structure mirrored exactly so
# every relative path (tsconfig extends ../../tsconfig.base.json) and
# workspace:* link resolves identically.
DIRS=(apps/mcp apps/cli packages/core packages/schema packages/projectmd packages/density packages/ui)

EXCLUDES=(--exclude node_modules --exclude dist --exclude .turbo \
  --exclude 'src/generated' --exclude '*.tsbuildinfo' --exclude .git \
  --exclude .DS_Store --exclude .buffalo)

for d in "${DIRS[@]}"; do
  mkdir -p "$DEST/$d"
  rsync -a --delete "${EXCLUDES[@]}" "$SRC/$d/" "$DEST/$d/"
done

cp "$SRC/tsconfig.base.json" "$DEST/tsconfig.base.json"
cp "$SRC/LICENSE" "$DEST/LICENSE"

cat > "$DEST/pnpm-workspace.yaml" <<'YAML'
packages:
  - "apps/*"
  - "packages/*"
YAML

cat > "$DEST/package.json" <<'JSON'
{
  "name": "buffalo-projects-tools",
  "version": "0.0.0",
  "private": true,
  "description": "Public MCP server + CLI for Buffalo Projects.",
  "packageManager": "pnpm@10.33.4",
  "scripts": {
    "build": "pnpm -r build",
    "typecheck": "pnpm -r typecheck",
    "smoke": "pnpm --filter buffalo-projects-mcp smoke"
  },
  "license": "MIT"
}
JSON

cat > "$DEST/.gitignore" <<'GI'
node_modules/
dist/
*.tsbuildinfo
src/generated/
.DS_Store
.buffalo/
*.log
GI

# Point each published package's repository at the public repo.
for app in mcp cli; do
  node -e "
    const fs=require('fs');
    const f='$DEST/apps/$app/package.json';
    const p=JSON.parse(fs.readFileSync(f,'utf8'));
    p.repository={type:'git',url:'git+$REPO_URL',directory:'apps/$app'};
    p.homepage='https://buffaloprojects.com';
    fs.writeFileSync(f, JSON.stringify(p,null,2)+'\n');
  "
done

# --- README: concise, leads with energy -------------------------------------
cat > "$DEST/README.md" <<'MD'
# Buffalo Projects — Agent Tools

**Your shipped work, read and written by your AI — and routed to what's next in Buffalo.**

The MCP server and CLI for [Buffalo Projects](https://buffaloprojects.com). Your
record is a living trajectory: what you've shipped, and what you're building
toward. These tools let you and your agent write to it from where you already
build, and pull the Buffalo events, grants, and programs that fit what you're
making.

Pure clients — they talk to the hosted API with a token you supply. No server,
no secrets. Read the source.

## MCP — hand your agent your record

```jsonc
{
  "mcpServers": {
    "buffalo-projects": {
      "command": "npx",
      "args": ["-y", "buffalo-projects-mcp@latest"],
      "env": { "BUFFALO_TOKEN": "bp_..." }
    }
  }
}
```

Get a token at <https://buffaloprojects.com/app/settings>. Now your agent can
log what you ship, read your record, and answer "what should I apply to in
Buffalo?"

## CLI

```bash
npm i -g buffalo-projects
buffalo login
buffalo targets          # Buffalo grants, events & programs that fit what you build
buffalo log "shipped X"
```

## Build it

pnpm workspace. The shared `@buffalo/*` packages are vendored from the Buffalo
Projects monorepo and bundled in at build time, so each published package ships
self-contained.

```bash
pnpm install && pnpm build && pnpm smoke
```

MIT
MD

# --- server.json: official MCP registry manifest ----------------------------
cat > "$DEST/server.json" <<JSON
{
  "\$schema": "https://static.modelcontextprotocol.io/schemas/2025-09-29/server.schema.json",
  "name": "io.github.rhinehart514/buffalo-projects-mcp",
  "description": "Hand your AI agent your builder record: log what you ship and route to the Buffalo grants, events, and programs that fit what you're building.",
  "version": "${MCP_VERSION}",
  "repository": {
    "url": "https://github.com/${REPO_SLUG}",
    "source": "github"
  },
  "packages": [
    {
      "registryType": "npm",
      "identifier": "buffalo-projects-mcp",
      "version": "${MCP_VERSION}",
      "transport": { "type": "stdio" },
      "environmentVariables": [
        {
          "name": "BUFFALO_TOKEN",
          "description": "Your Buffalo Projects API token (bp_...) from buffaloprojects.com/app/settings.",
          "isSecret": true,
          "isRequired": false
        }
      ]
    }
  ]
}
JSON

# --- smithery.yaml: Smithery deploy manifest --------------------------------
cat > "$DEST/smithery.yaml" <<'YAML'
startCommand:
  type: stdio
  configSchema:
    type: object
    properties:
      BUFFALO_TOKEN:
        type: string
        title: Buffalo Projects token
        description: Your API token (bp_...) from buffaloprojects.com/app/settings
  commandFunction: |-
    (config) => ({
      command: 'npx',
      args: ['-y', 'buffalo-projects-mcp@latest'],
      env: config.BUFFALO_TOKEN ? { BUFFALO_TOKEN: config.BUFFALO_TOKEN } : {}
    })
YAML

echo "Done. Vendored $(printf '%s ' "${DIRS[@]}") + README/server.json/smithery.yaml into:"
echo "  $DEST"
