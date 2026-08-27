# Buffalo Projects

Buffalo Projects makes useful things for people trying to do things in Buffalo and Western New York.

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

- `STATE.md`: current understanding, uncertainty, and attention
- `CONTEXT.md`: canonical domain language shared across products and probes
- `context/PRODUCT.md`: what exists and its material boundaries
- `context/HISTORY.md`: consequential causality the present cannot explain
- `context/TASTE.md`: project judgment that materially changes what good means here
- `AGENTS.md`: authority, exact local procedures, and trust boundaries

The repository and live systems own current behavior. Accepted architecture lives in `docs/adr`; [ADR 0003](docs/adr/0003-expand-through-the-local-action-engine.md) defines how new products and probes relate to the durable company engine. Structural design ownership lives in `docs/design/README.md`; dated research and studies remain evidence. Strategy, roadmaps, ideation, coherence, and public narrative are views constructed for the work rather than permanent context files.
