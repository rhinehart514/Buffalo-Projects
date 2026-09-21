# Buffalo Projects

Buffalo Projects helps people find opportunities and make things in Buffalo and Western New York. This repository contains the public discovery site, owner-controlled project tools, organization and Space management, cohort infrastructure, and agent interfaces.

Buffalo Projects × 469 Franklin's operating commitment is one shipped project each week. When nothing ships, the team must open-source a useful project instead. Rolling 12-week participation and a science-fair-style public day are the program direction, not a claim that every workflow is already deployed.

## Start here

- [Codebase and current capabilities](docs/architecture/codebase.md)
- [Product decisions and remaining choices](docs/product/operating-model.md)
- [Execution roadmap and parallel work](docs/roadmap/README.md)
- [Public MCP endpoints and tools](docs/architecture/public-mcp.md)
- [Contributing and verification](CONTRIBUTING.md)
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
| `campaigns`, `design`, `artifacts`, `output` | Separate campaign work and retained design/release evidence; not interchangeable with production source |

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

Code on a branch, passing tests, a successful build, and a verified production deployment are different states. The [September 21 verification record](docs/releases/2026-09-21/verification.md) records what was actually checked. A known Jobs deployment credential failure is tracked in [#50](https://github.com/rhinehart514/Buffalo-Projects/issues/50).

Individuals remain in charge of their work. Organizations and independently operated Spaces retain their own publishing, participation and access decisions.
