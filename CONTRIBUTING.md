# Contributing to Buffalo Projects

Buffalo Projects is free and open source (MIT). Contributions are welcome.

## Repo layout

A pnpm + turbo monorepo: three apps, five packages.

| Path                 | What it is                                                           |
| -------------------- | -------------------------------------------------------------------- |
| `apps/web`           | Next.js 15 App Router — the entire UI + API                          |
| `apps/cli`           | the `buffalo` CLI, published to npm as **buffalo-projects**          |
| `apps/mcp`           | the MCP server, published as **buffalo-projects-mcp**                |
| `packages/schema`    | Zod schemas + types — source of truth for shape                      |
| `packages/core`      | repository interfaces + pure helpers, incl. the codebase scan engine |
| `packages/density`   | density scoring                                                      |
| `packages/projectmd` | `project.md` parse + serialize                                       |
| `packages/ui`        | plain HTML renderer for CLI preview                                  |

`apps/cli` and `apps/mcp` consume `@buffalo/*` packages via `workspace:*`; they
are **bundled** at publish time (tsup), so the published packages are
self-contained and don't depend on the internal libs.

## Setup

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local   # web only; fill in if running it
```

Requires Node 24.x and pnpm 10.

## Common commands

```bash
pnpm dev            # web on localhost:3000
pnpm typecheck      # all packages
pnpm test           # Vitest + coverage (web)
pnpm lint           # eslint, web
pnpm --filter buffalo-projects-mcp smoke   # MCP server smoke test
```

### Working on the CLI

```bash
# run from source (no build needed)
pnpm --filter buffalo-projects exec tsx src/index.ts scan --dry-run

# build the publishable bundle
pnpm --filter buffalo-projects build
node apps/cli/dist/index.js help
```

### Working on the MCP server

```bash
pnpm --filter buffalo-projects-mcp exec tsx src/index.ts   # stdio server
pnpm --filter buffalo-projects-mcp build
```

## Conventions

- TypeScript everywhere; keep `pnpm typecheck` green.
- Business logic lives in `apps/web/src/services/`, not components or stores.
- Don't hardcode colors in web route files — use `@/tokens` (enforced by
  `pnpm lint:colors`).
- Git hooks (lefthook): pre-commit runs eslint + prettier; pre-push runs
  typecheck + tests. Don't `--no-verify` past a real failure.
- We do **not** score the quality of a builder's work (no density verdicts in
  product/CLI/MCP surfaces). Detecting _what_ exists is fine; judging whether
  it's good enough is the builder's call.

## Pull requests

Keep changes small and coherent. Make sure `pnpm typecheck` and `pnpm test`
pass before opening a PR.

## License

By contributing you agree your contributions are licensed under the MIT
License — see [LICENSE](./LICENSE).
