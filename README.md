# Buffalo Projects

The live, sourced record of the builders, companies and opportunities in Buffalo and Western New York, open to people and to any agent.

Small regions don't get the data infrastructure big cities buy. We build it with agents: read every public source, keep each fact tied to where it came from, and hand it out free.

## What's live

| Surface                                        | Where                                                    |
| ---------------------------------------------- | -------------------------------------------------------- |
| Jobs and events across WNY, refreshed daily    | [buffaloprojects.com](https://buffaloprojects.com)       |
| Open jobs data (CC BY 4.0) and monthly reports | `/data/jobs`, `/api/jobs`, `/reports`                    |
| Public MCP server, no account needed           | `https://buffaloprojects.com/mcp` ([tools](docs/mcp.md)) |
| Organization pages, claimable                  | `/organizations`                                         |

Builders sign in to keep their own projects at `/projects`, private to each owner.

## Run it

Node 24.18.0 (`.nvmrc`), pnpm 10.33.4, Java 21 for the Firebase emulators.

```sh
corepack enable
pnpm install --frozen-lockfile
cp apps/web/.env.example apps/web/.env.local
pnpm dev
```

Real flows need local data. Run each in its own terminal:

```sh
pnpm emulators
pnpm seed:emulator
pnpm dev:emulator
```

Never point local work at production credentials.

## Check it

| Command                           | What it runs                                                                              |
| --------------------------------- | ----------------------------------------------------------------------------------------- |
| `scripts/check`                   | Lint ratchets, design-system lint, architecture boundaries, script tests (under a minute) |
| `pnpm verify:quick`               | Typecheck, lint, unit tests                                                               |
| `pnpm ship -m "<msg>" -- <paths>` | Commits only those paths, opens the PR and turns on auto-merge                            |

CI (`.github/workflows/ci.yml`) is the gate: its `gate` job needs fast checks, related tests, unit tests, deep checks and the production build. E2E and changed-file coverage run on every PR but report only. Merging to `main` deploys; `deploy.yml` confirms the rollout. Lefthook runs lint on commit and typecheck plus related tests on push. Use the pinned Node through `mise exec -- pnpm …`.

## Start here

- People see five nouns: Builder, Organization, Project, Job, Event, plus Stage, which is computed. Every other noun stays in code ([nouns](docs/product.md#nouns)).
- `apps/web/src` is split by domain; [architecture](docs/architecture.md) names the owner of every folder. Find it before adding a file.
- Pages and HTTP routes live in `apps/web/app`; a route file binds a handler from its domain, tested without a server.
- Anything a person can read is reachable by an agent through [MCP](docs/mcp.md).
- Every published fact names its source. [AGENTS.md](AGENTS.md) lists the rules that broke production once each.

## Workspaces

| Path                        | What it is                                                          |
| --------------------------- | ------------------------------------------------------------------- |
| `apps/web`                  | Next.js site, HTTP and MCP routes, every domain                     |
| `apps/mcp`, `apps/cli`      | Owner-authorized builder tools                                      |
| `packages/schema`           | Shared Project, WorkEntry and Organization contracts                |
| `packages/*`                | Builder tooling, capability and rendering boundaries, UI primitives |
| `plugins/buffalo-discovery` | Assistant plugin for jobs and events                                |
| `gtm`                       | Job-source registry and events directory read by the refresh        |

## Docs

- [Product](docs/product.md): decisions, boundaries, the nouns
- [Architecture](docs/architecture.md): who owns what, and the rules each domain keeps
- [Operations](docs/operations.md): release, the daily refresh, sources, audits
- [MCP](docs/mcp.md): endpoints and tools
- [AGENTS.md](AGENTS.md): rules for anyone, human or agent, changing this repo

Security issues: see [SECURITY.md](SECURITY.md). Don't open a public issue.
