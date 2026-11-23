# Buffalo Projects

Buffalo Projects is the live, sourced record of the builders, companies and opportunities in Buffalo and Western New York, open to people and to any agent. This repository contains the public discovery site, owner-controlled project tools, organization records and the agent interfaces.

Live today: a map of Buffalo jobs and events, refreshed daily, with open data (`/data/jobs`), monthly jobs reports and a free public MCP server (`/mcp`). Public builder profiles are closed (`PUBLIC_PROFILES_OPEN`), and the signed-in app (`/app`) and organization claims sit behind a beta gate.

## Start here

- [Product decisions and boundaries](docs/product/operating-model.md)
- [Codebase map and data flow](docs/architecture/codebase.md)
- [Release, deploy and the daily refresh](docs/runbooks/release.md)
- [Public MCP endpoints and tools](docs/architecture/public-mcp.md)
- [Contributing and verification](CONTRIBUTING.md)
- [Reporting a vulnerability](SECURITY.md)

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

The public [Buffalo Projects Tools repository](https://github.com/rhinehart514/buffalo-projects-tools) is a separate local job-application MCP. This private monorepo is not made public by its MIT license file.

## Development

Use the versions pinned in `package.json` and `.nvmrc`. At the documented baseline they are Node 24.18.0 and pnpm 10.33.4. Firebase emulator workflows also need Java 21.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

For isolated local work, use `pnpm emulators`, `pnpm seed:emulator`, and `pnpm dev:emulator` in the appropriate terminals. Do not substitute production credentials for emulator configuration. Read [Contributing](CONTRIBUTING.md) before running tests, imports, migrations or release commands.

## Status is evidence, not a label

Code on a branch, passing tests, a successful build, and a verified production deployment are different states. Only the last one is live.

Individuals remain in charge of their work. Organizations and independently operated Spaces retain their own publishing, participation and access decisions.
