# Buffalo Projects Docs

This directory is the current documentation home while the dedicated
`apps/docs` site is reserved for a future Starlight build.

## Start Here

- [Development Guide](./DEVELOPMENT_GUIDE.md) - local setup, commands, and workspace layout
- [Architecture](./ARCHITECTURE.md) - app/package boundaries and runtime model
- [Deployment](./DEPLOYMENT.md) - production deployment runbook
- [Testing Guide](./TESTING.md) - current test layout, commands, and PR testing expectations
- [Product Docs](./product/README.md) - product direction, PRD, design, page map, and launch docs
- [Builder Culture 2026 Refinement](./product/BUILDER_CULTURE_2026.md) - X-native builder-culture wedge, asks, IA/UX direction, and release sequence
- [UI Component, Layout, and Page Log](./product/UI_COMPONENT_LAYOUT_PAGE_LOG.md) - living redesign inventory for primitives, reusable components, layouts, IA, and route migration
- [Design System Drift Notes](./DESIGN_SYSTEM_DRIFT.md) - intentional exceptions from UI drift checks
- [Specs Index](./specs/README.md) - deeper implementation references with status labels
- [Package Map](../packages/README.md) - package ownership and boundaries
- [Cleanup Review Guide](./CLEANUP_REVIEW_GUIDE.md) - how to review the monorepo cleanup diff
- [Project Density Rubric](./project-density-rubric.md) - how project completeness is evaluated
- [Wedge Strategy](./WEDGES.md) - product strategy source of truth
- [Wedge Implementation Map](./WEDGE_IMPLEMENTATION_MAP.md) - route/component alignment

## Working Docs

- `docs/specs/` contains deeper implementation specs. Treat them as references
  with status labels, not as the first runbook for setup or contribution.
- `docs/archived/` contains older planning material and historical goal-state
  artifacts, including deferred spec families. Treat them as context, not
  current source of truth.
- `docs/research/` contains research notes that inform strategy but are not
  direct build instructions.

## Cleanup Rule

Docs should point to current monorepo paths:

- web routes and API handlers: `apps/web/app/...`
- web services, hooks, components, and tests: `apps/web/src/...`
- portable domain logic: `packages/...`
- runtime assets: `apps/web/public/...`
