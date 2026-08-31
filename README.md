# Buffalo Projects

Buffalo Projects is a public-benefit initiative building in Buffalo and Western New York. Read [`COMPANY.md`](COMPANY.md) for its durable meaning and public interpretation.

Jobs and Events are live public products at [buffaloprojects.com](https://buffaloprojects.com). The repository also contains authenticated Projects and published adapters from earlier work. [Buffalo Apply](https://github.com/rhinehart514/buffalo-projects-tools) lives in a separate repository.

## Repository

Buffalo Projects is a Node 24 and pnpm 10 monorepo:

- `apps/web`: Next.js public product, authenticated product, and APIs
- `apps/cli`: published `buffalo-projects` CLI
- `apps/mcp`: published Buffalo Projects MCP server
- `packages/*`: shared schema, domain logic, project markdown, density, scanning, and UI

Install dependencies with `pnpm install`.

- `pnpm check`: normal repository gate
- `pnpm check:deep`: dependency, cycle, full test, and Firebase rules gate
- `pnpm build`: release-sensitive web build

## Project memory

Start with the [`context map`](context/README.md). It identifies every canonical owner and gives small reading paths for implementation, product direction, human-facing work, trust boundaries, public claims, and releases.

The repository and live systems own current behavior. [`docs/adr`](docs/adr/README.md) indexes accepted architecture; [ADR 0005](docs/adr/0005-build-the-shared-intelligence-and-capability-layer.md) defines the shared-Intelligence, Capability, Infrastructure, first-party product, and institutional strategy, [ADR 0006](docs/adr/0006-use-buffalo-projects-native-company-grammar.md) defines the native company grammar, and [ADR 0003](docs/adr/0003-expand-through-the-local-action-engine.md) governs consequential workflows and their probes. Structural design ownership lives in [`docs/design/README.md`](docs/design/README.md). [`docs/research`](docs/research/README.md) indexes dated evidence without promoting it into project truth.
