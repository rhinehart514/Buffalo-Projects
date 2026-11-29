# Buffalo Projects

**Regional startup ecosystem infrastructure for Buffalo and Western New York.**

[buffaloprojects.com](https://buffaloprojects.com) is the live, sourced, agent-accessible economic graph of builders, organizations, jobs, events, and opportunities across the 8-county Western New York region (Erie, Niagara, Chautauqua, Cattaraugus, Allegany, Wyoming, Genesee, and Orleans). This monorepo contains the public discovery site, owner-controlled project tools, organization records, and agent interfaces.

It is open to people and to any agent. It is not a startup studio, founder copilot, generic job board, or gated community—those surfaces are ways to experience the infrastructure, not the boundary of what it does.

> **Feature litmus test:** *Shared foundation for every builder, or work done for one? Build the first.*

## Live vs. Gated Status

### Live in Production
- **Daily WNY Jobs & Events Map:** Continuously refreshed from curated regional sources in [`gtm/`](gtm/), with historical tracking (first-seen dates, reposts, and coverage accuracy).
- **Open Jobs Data (`/data/jobs`):** Public, attributed dataset published under **CC BY 4.0** with no account or paywall.
- **Public MCP Server (`/mcp`):** Free, accountless Model Context Protocol endpoint exposing Buffalo/WNY jobs, events, and organization data to external AI assistants (see [Public MCP](docs/architecture/public-mcp.md), [Jobs MCP](docs/jobs-mcp.md), and [Events MCP](docs/events-mcp.md)).
- **Organization Pages & Monthly Reports:** ~120 regional organization pages built from sourced jobs and events, plus monthly reporting (Tech Hiring Pulse, employer coverage, weekly accuracy).
- **Tuesday Night Check-Ins:** Weekly builder check-ins at 469 Franklin (independently operated) on a rolling 12-week participation model.

### Gated or Under Rebuild
- **Builder Profiles & Signed-In `/app`:** Public builder profiles are closed (`PUBLIC_PROFILES_OPEN`), and the signed-in app (`/app`) and organization claims sit behind a beta gate while being rebuilt around provenance and currency.
- **Intelligence Layer ([`docs/intelligence/`](docs/intelligence/README.md)):** Feature-flagged behind `BUFFALO_INTELLIGENCE_ENABLED=1` and `BUFFALO_CHAT_MODEL_ENABLED=1`.

## Start Here

- [Product decisions and boundaries](docs/product/operating-model.md)
- [Engineering & product rules](AGENTS.md)
- [Codebase map and data flow](docs/architecture/codebase.md)
- [Bounded contexts](CONTEXT-MAP.md)
- [Regional & domain glossary](GLOSSARY.md)
- [Architecture Decision Records](docs/adr/)
- [Release, deploy, and the daily refresh](docs/runbooks/release.md)
- [Public MCP endpoints and tools](docs/architecture/public-mcp.md)
- [Contributing and verification](CONTRIBUTING.md)
- [Reporting a vulnerability](SECURITY.md)

## Workspaces

| Path | Responsibility |
| --- | --- |
| `apps/web` | Next.js website, HTTP routes, public discovery, domain services, and management views |
| `apps/mcp` | Local builder MCP for authorized project and work continuity |
| `apps/cli` | Terminal access to builder workflows |
| `packages/schema` | Shared `Project`, `WorkEntry`, and organization contracts |
| `packages/core`, `projectmd`, `project-client`, `scanner`, `density` | Builder tooling and portable project support |
| `packages/module-contracts`, `capability-runtime`, `projection-contracts`, `surface-runtime` | Domain capability and rendering boundaries |
| `packages/ui` | Shared UI primitives |
| `plugins/buffalo-discovery` | Assistant plugin for public jobs and events discovery |
| `gtm` | Curated job-source registry (`jobs-seed.json`, `jobs-research/`) and local events directory read by the refresh scripts |
| `tools/oxlint/anti-slop` | Custom anti-slop lint rules |

The public [Buffalo Projects Tools repository](https://github.com/rhinehart514/buffalo-projects-tools) is a separate local job-application MCP.

## Development

Use the versions pinned in `package.json` and `.nvmrc` (Node `24.18.0` and pnpm `10.33.4`). Firebase emulator workflows also require Java 21.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

For isolated local work, run `pnpm emulators`, `pnpm seed:emulator`, and `pnpm dev:emulator` in separate terminals. Do not substitute production credentials for emulator configuration.

Common verification commands:

```sh
pnpm test
pnpm lint
pnpm typecheck
pnpm check
```

Read [Contributing](CONTRIBUTING.md) before running tests, imports, migrations, or release commands.

## Status Is Evidence, Not a Label

Code on a branch, passing tests, a successful build, and a verified production deployment are different states. Only the last one is live.

Individuals remain in charge of their work. Organizations and independently operated Spaces retain their own publishing, participation, and access decisions.

## License

- **Source code:** Publicly licensed under the [MIT License](LICENSE).
- **Public jobs dataset (`/data/jobs`):** Published under **CC BY 4.0** (attribution required).
