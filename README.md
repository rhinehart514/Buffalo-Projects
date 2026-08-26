# Buffalo Projects

Buffalo Projects is free local help for making something happen in Buffalo and Western New York. A person stays in charge of their Project, choices, identity, relationships, and credit.

## What exists

- An accountless Map at `/` with source-attributed Jobs and Events.
- Focused Jobs and Events views at `/jobs` and `/events`, plus indexable detail routes.
- Guides, methodology, legal pages, and current local reports.
- Interest registration for a planned free working room at 469 Franklin Makerspace.
- Maintained inherited Projects, builder records, CLI, MCP, invitations, vouches, and integrations for current users.

The Map and public information are live. The room is planned, not proved. Inherited capabilities are not the current public invitation.

## Current strategy

Use one hosted room to test whether an ordinary explanation can become useful completed work, choices returned to the person, and follow-through kept. The Map supports that work when current local information helps. Private continuity appears only when someone chooses it and the trust boundary is safe.

Read `STATE.md` for the company model, evidence, strategic dispositions, contradictions, and next proof. Read `PUBLIC.md` for outward meaning and claims. Read `DESIGN.md` for interface decisions.

## Repository

Buffalo Projects is a Node 24 and pnpm 10 monorepo:

- `apps/web`: Next.js product and APIs
- `apps/cli`: published `buffalo-projects` CLI
- `apps/mcp`: published Buffalo Projects MCP server
- `packages/*`: schema, pure domain logic, project markdown, density, scanning, and UI

Install dependencies with `pnpm install`.

- `pnpm check`: normal repository gate
- `pnpm check:deep`: dependency, cycle, full test, and Firebase rules gate
- `pnpm build`: release-sensitive web build

## Context owners

- `AGENTS.md`: routing, authority, trust boundaries, repository ownership, and proof
- `STATE.md`: accepted company model and current strategic state
- `PUBLIC.md`: public narrative and claims boundary
- `DESIGN.md`: interface rules
- `docs/adr`: accepted architecture decisions
- `docs/research` and `docs/gtm`: dated evidence and recommendations

Reachable production owns what is live. Code and tests own local implementation claims. Neither proves use or outcomes by itself.
