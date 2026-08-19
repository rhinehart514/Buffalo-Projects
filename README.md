# Buffalo Projects

Buffalo Projects is building a free incubator for Buffalo and Western New York. It begins with free public utilities and a planned Open Cohort, then earns deeper support by helping real Projects move forward.

## What exists now

- The accountless public Map at `/` brings current, source-attributed Jobs and Events into one searchable Buffalo and Western New York view
- Jobs and Events keep separate pages at `/jobs` and `/events`, with their own metadata and focused layer state
- `/`, `/jobs`, and `/events` share one Map experience rather than becoming separate directory interfaces
- Individual Job and Event details remain separate, indexable routes
- `/open-cohort` explains the planned free, in-person Open Cohort and accepts interest registrations
- Public guides and methodology pages help people understand sources and complete useful local workflows
- Authenticated Projects, builder records, the command-line interface (CLI), and the Model Context Protocol (MCP) server remain maintained inherited capabilities, but they are not the current public invitation

The Map routes people to the source that owns each opening or event. Buffalo Projects does not accept job applications, operate external events, sell ranking, or invent missing location facts.

## What Buffalo Projects is testing

The active test is whether one free, beginner-safe room helps people make meaningful progress on something they want to learn or build. No Open Cohort is active, no dates are announced, and no attendance or outcome has been proven.

The planned first format is 12 people at 469 Franklin Makerspace, twice monthly from 5 to 8 PM. These details remain plans until the venue authority, schedule, accessibility, capacity, facilitation, consent, equipment, conduct, arrival, and cancellation plan are confirmed.

## Product direction

The Buffalo Projects roadmap is:

- **Find it.** See what exists and what could help through free Public Utilities.
- **Make it.** Start something or move an unfinished Project forward through the Incubator, beginning with Open Cohort.
- **Keep going.** Preserve what changed, complete promised follow-through, work with useful people, and continue when the Project Owner chooses.

Open Cohort is the first delivery format for the Incubator. It is not a membership gate or a separate permanent product line. Buffalo Projects must run useful rooms and complete the promised follow-through before presenting the Incubator as proven.

Every product surface should help someone find it, make it, or keep going. The detailed product truth, proof gates, and current lifecycle live in `CONTEXT.md`.

## Repository

This is a Node 24 and pnpm 10 monorepo:

- `apps/web`: Next.js public product, application, and application programming interfaces (APIs)
- `apps/cli`: published `buffalo-projects` CLI
- `apps/mcp`: published Buffalo Projects MCP server
- `packages/*`: shared schema, pure domain logic, project-markdown, density, scanning, and interface packages

Install dependencies with `pnpm install`. Run the normal repository gate with `pnpm check`. Run the full gate, including dependency checks and Firebase rules, with `pnpm check:deep`.

## Documentation authority

- `AGENTS.md` records current product truth, trust boundaries, implementation ownership, and proof requirements
- `CONTEXT.md` gives the current product shape and shared language
- `DESIGN.md` records the active interface rules
- `docs/adr/0002-product-architecture.md` records how Public information, the Incubator, and Projects fit into one product
- `docs/design/README.md` explains the current interface layers, surface shells, and ownership boundaries
- `docs/adr` contains accepted architecture decisions
- `docs/research` contains dated evidence, not permanent product truth
- `design` and `docs/design` contain bounded studies and reference artifacts unless a file explicitly says it is production authority

When these files disagree with rendered behavior or current data, verify the product and update the documentation. A route, schema, generated board, or inherited feature does not create a product commitment by itself.
