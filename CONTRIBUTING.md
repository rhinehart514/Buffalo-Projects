# Contributing

## Setup and boundaries

Use the pinned Node and pnpm versions from `package.json`, install with the lockfile, and use Firebase emulators for local data. Java 21 is required by the repository's emulator CI setup. Environment files, account data, customer files and credentials do not belong in commits, test fixtures, issue bodies or screenshots.

The repository includes independent campaign and design work. A file outside the primary app is not automatically dead code. Deletions and moves need evidence of ownership and references, including build scripts and deployments.

## Where changes belong

Read the [codebase map](docs/architecture/codebase.md) and [roadmap](docs/roadmap/README.md). A domain owns its records, validation and public projection. HTTP and MCP entry points compose those capabilities rather than reimplementing them.

Use a branch for a coherent outcome. Several branches may proceed together, but only one should own an overlapping shared-contract change. Another agent's unmerged work is not permission to overwrite it. Avoid unrelated formatting, dependency upgrades and file moves in behavioral PRs.

## Checks

From the repository root:

```sh
pnpm check
pnpm check:deep
node --experimental-strip-types --test apps/web/scripts/event-search.test.mjs
pnpm --filter @buffalo/web exec vitest run app/mcp src/events app/api/jobs/mcp
```

The Node suite exercises the actual pure Event-search implementation without package installation or credentials. The Vitest command exercises domain behavior and MCP transport composition. Neither replaces `check:deep`, changed-file coverage, the production build, emulator rules or browser journeys. The separate Public MCP contracts workflow runs targeted checks even when a broader gate fails earlier.

Public protocol changes require a real protocol journey, not only direct function tests. Changes to owner data also require authorization, withdrawal and deletion regression cases. User-interface changes need rendered desktop and narrow-screen checks.

## PR evidence

A PR identifies its issue, observable outcome, changed modules, preserved compatibility, tests run, checks not run, known failures, and rollback. Test counts from an earlier PR or another commit are not evidence for the current diff. A work log records activity; a release needs an inspectable result.

Keep the [documentation index](docs/README.md) current. Product decisions, architecture, runbooks and dated verification records have different jobs. Historical research stays available but does not silently override a newer accepted decision.

## Release

A merge can trigger deployment. Opening a PR is not release authorization. Follow the [release runbook](docs/runbooks/release.md); leave existing checks, secrets, repository protections and production unchanged unless the assignment specifically authorizes those actions.
