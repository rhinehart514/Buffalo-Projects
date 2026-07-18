# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Read `AGENTS.md` first. It is the canonical repo contract — product
invariants, monorepo layout, routes, API namespaces, architecture
boundaries, UI rules, commands, and known drift. Do not duplicate it
here; duplicate instructions drift. When this file conflicts with
`AGENTS.md`, `AGENTS.md` wins.

This file adds only what `AGENTS.md` does not: a pointer to the root-doc
map. Read `PROJECT_DOCS.md` for task routing and authority. `FORWARD.md`
owns current decisions and order. `status.md` is a dated generated export,
not current authority.

## Root docs by task

`PROJECT_DOCS.md` is the canonical map. In brief:

- `MISSION.md` / `POSITIONING.md` — product head and market claim.
- `STRATEGY.md` / `structure.md` — current choices and operating model.
- `FORWARD.md` — current decisions, drift, and next-route queue.
- `GTM-ENGINE.md` / `gtm-context.md` — durable product-market doctrine
  and live Buffalo configuration.
- `DOMAIN.md` / `WORK-SPEC.md` — data/privacy rules and record vocabulary.
- `DESIGN.md` / `PRIMITIVES.md` — UI direction and primitive contract.

# GTM

@./gtm-context.md

## Current state

Current strategic decisions, implementation drift, and candidate proof
routes live in `FORWARD.md`. Verify implementation claims against code,
tests, and rendered behavior.

## Working notes

- For UI work, run a browser check against the actual local route
  (`pnpm dev:emulator`, then sign in with the seeded dev login). Judge a
  surface as sendable by rendering it, not by a code checklist.
- Dynamic pages never return a true HTTP 404 (Next.js streaming keeps the
  status 200); to check whether a builder page is really published, hit
  the JSON twin at `/b/[handle]/json`, not the HTML page.
