# Buffalo Projects

**Build it in Buffalo.** We help more people in Buffalo build things, and help them get further. Keep your project in one place, private to you, next to the jobs, events and funding open in Buffalo and Western New York.

[**3,826 active job openings**](https://buffaloprojects.com/api/jobs?limit=1) across Western New York on December 15, 2026. We refresh the listings daily and link each one to its source.

Anyone can use the [open data](https://buffaloprojects.com/data/jobs) and public API. From November 30 through December 15, 2026, our [MCP server](docs/mcp.md) recorded **186 reads from 36 outside clients**, including automated checks. **17** returned to read again on another day.

Small regions don't get the data infrastructure big cities buy. We build it with agents: read every public source, keep each fact tied to where it came from, and hand it out free.

## What's live

| Surface                                        | Where                                                    |
| ---------------------------------------------- | -------------------------------------------------------- |
| Jobs and events across WNY, refreshed daily    | [buffaloprojects.com](https://buffaloprojects.com)       |
| Open jobs data (CC BY 4.0) and monthly reports | `/data/jobs`, `/api/jobs`, `/reports`                    |
| MCP server, no key for public tools            | `https://buffaloprojects.com/mcp` ([tools](docs/mcp.md)) |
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

`mise exec -- pnpm check` is the gate CI runs: lints, typecheck and script tests. `pnpm ship -m "<title>" -m "<why, and what you tested>" -- <paths>` commits those paths, opens the PR and turns on auto-merge. The full gate is in [operations](docs/operations.md#gate).

## Start here

- Screens use few, plain words ([nouns](docs/product.md#nouns)). Every other noun stays in code.
- `apps/web/src` is split by domain; [architecture](docs/architecture.md) names the owner of every folder. Find it before adding a file.
- Pages and HTTP routes live in `apps/web/app`; a route file binds a handler from its domain, tested without a server.
- Anything a person can read is reachable by an agent through [MCP](docs/mcp.md).
- Every published fact names its source. [AGENTS.md](AGENTS.md) lists the rules that broke production once each.

## Workspaces

| Path                        | What it is                                                |
| --------------------------- | --------------------------------------------------------- |
| `apps/web`                  | Next.js site, HTTP and MCP routes, every domain           |
| `apps/mcp`, `apps/cli`      | Owner-authorized builder tools                            |
| `packages/schema`           | Shared Project record, Organization and job pay contracts |
| `packages/*`                | Builder tooling, capability and rendering boundaries      |
| `plugins/buffalo-discovery` | Assistant plugin for jobs and events                      |

## Docs

- [Product](docs/product.md): what this is, what we are trying, the hard limits
- [Architecture](docs/architecture.md): who owns what, and the rules each domain keeps
- [Operations](docs/operations.md): release, the daily refresh, sources, audits
- [MCP](docs/mcp.md): endpoints and tools
- [AGENTS.md](AGENTS.md): rules for anyone, human or agent, changing this repo, and which guide in `docs/agents/` fits the task

Security issues: see [SECURITY.md](SECURITY.md). Don't open a public issue.
