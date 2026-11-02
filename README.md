# Buffalo Projects

Buffalo Projects helps people find opportunities and make things in Buffalo and Western New York. This repository contains the public discovery site, owner-controlled project tools, organization and Space management, cohort infrastructure, and agent interfaces.

Live today: a map of Buffalo jobs and events, refreshed daily, with open data, monthly jobs reports and a free public MCP server (`/mcp`). Builder profiles, organization pages, project tools and weekly Tuesday nights at 469 Franklin (independently operated) are live, with little outside use so far. The team's commitment is to ship a project each week, or open-source a useful one. What's live, unmerged and planned is tracked in the [roadmap](docs/roadmap/README.md).

## Start here

- [Product decisions and boundaries](docs/product/operating-model.md)
- [Roadmap: where things stand and what's next](docs/roadmap/README.md)
- [Codebase map and data flow](docs/architecture/codebase.md)
- [Release, deploy and the daily refresh](docs/runbooks/release.md)
- [Public MCP endpoints and tools](docs/architecture/public-mcp.md)
- [Contributing and verification](CONTRIBUTING.md)
- [Reporting a vulnerability](SECURITY.md)
- [Documentation index](docs/README.md)

## Workspaces

| Path | Responsibility |
| --- | --- |
| `apps/web` | Next.js website, HTTP routes, public discovery, domain services and management views |
| `apps/mcp` | Local builder MCP for authorized project and work continuity |
| `apps/cli` | Terminal access to builder workflows |
| `packages/schema` | Shared Project, WorkEntry and organization contracts |
| `packages/core`, `projectmd`, `project-client`, `scanner`, `density` | Builder tooling and portable project support |
| `packages/module-contracts`, `capability-runtime`, `projection-contracts`, `surface-runtime` | Domain capability and rendering boundaries |
| `packages/ui` | Shared UI primitives |
| `plugins/buffalo-discovery` | Assistant plugin for public jobs and events discovery |
| `gtm` | Curated job-source registry and local events directory read by the refresh scripts |

The public [Buffalo Projects Tools repository](https://github.com/rhinehart514/buffalo-projects-tools) is a separate local job-application MCP. This private monorepo is not made public by its MIT license file or by the weekly open-source commitment.

## Development

Use the versions pinned in `package.json` and `.nvmrc`. At the documented baseline they are Node 24.18.0 and pnpm 10.33.4. Firebase emulator workflows also need Java 21.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

For isolated local work, use `pnpm emulators`, `pnpm seed:emulator`, and `pnpm dev:emulator` in the appropriate terminals. Do not substitute production credentials for emulator configuration. Read [Contributing](CONTRIBUTING.md) before running tests, imports, migrations or release commands.

## Status is evidence, not a label

Code on a branch, passing tests, a successful build, and a verified production deployment are different states. Dated records of what was actually checked are in [`docs/releases/`](docs/releases/).

Individuals remain in charge of their work. Organizations and independently operated Spaces retain their own publishing, participation and access decisions.
