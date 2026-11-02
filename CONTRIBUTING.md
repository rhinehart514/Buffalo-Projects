# Contributing

## Setup and boundaries

Use the pinned Node and pnpm versions from `package.json`, install with the lockfile, and use Firebase emulators for local data. Java 21 is required by the Firestore emulator that `pnpm verify` uses. Environment files, account data, customer files and credentials do not belong in commits, test fixtures, issue bodies or screenshots.

Deletions and moves need evidence of ownership and references, including build scripts and deployments.

## Where changes belong

Read the [codebase map](docs/architecture/codebase.md) and [roadmap](docs/roadmap/README.md). A domain owns its records, validation and public projection. HTTP and MCP entry points compose those capabilities rather than reimplementing them.

Use a branch for a coherent outcome. The maintainer usually combines finished work, runs the gate once and merges to `main` directly instead of opening a PR for each workstream. A PR is optional, not a required step. Several branches may proceed together, but only one should own an overlapping shared-contract change. Another agent's unmerged work is not permission to overwrite it. Avoid unrelated formatting, dependency upgrades and file moves in behavioral changes.

Work in the checkout you were started in. Don't create extra worktrees or Desktop copies: on 11/2 nineteen stale worktrees had to be archived and removed. Old branch tips and stashes from that cleanup are kept under `refs/archive/`, and the worktrees' uncommitted changes are in `~/.buffalo-projects/archive-2026-11-02/`.

## Checks

There is no hosted CI. The quality gate runs locally, and Vercel deploys `main` as soon as it moves.

- **pre-commit** (lefthook): ESLint, the anti-slop ratchet and Prettier on staged files only.
- **pre-push** (`scripts/pre-push.mjs`): typecheck, workspace lint, the anti-slop ratchet, and the web and package unit tests related to files changed since the remote branch (or `origin/main`). Pushes that only delete refs skip it.
- **Before merging to `main`**: `pnpm verify` must pass. It runs the production dependency audit, `pnpm check:deep`, changed-file coverage against `origin/main`, the production build, and the public and analytics Chromium E2E suites. The build and E2E use synthetic public Firebase config and blank every `.env.local` key, so they never touch live services.
- `pnpm verify:quick` (typecheck, lint, script and unit tests without coverage) is the faster loop while working.

`pnpm verify` needs network access for the audit, Java 21 for the Firestore emulator (`brew install openjdk@21`) and Playwright Chromium (`pnpm --filter @buffalo/web exec playwright install chromium`). A step whose infrastructure is missing reports `SKIP` with the reason; treat a skip as a check not run in the PR. `--no-audit`, `--no-build`, `--no-e2e` and `--keep-going` narrow or continue a run. `LEFTHOOK=0` bypasses hooks in an emergency, not the merge gate.

For MCP and domain work, `pnpm --filter @buffalo/web exec vitest run app/mcp src/events app/api/jobs/mcp app/api/events/mcp` is a quick protocol check. Unit tests never load `.env.local` and strip AI and admin credentials (`apps/web/src/test/live-service-env.ts`), so they cannot reach live services.

Public protocol changes require a real protocol journey, not only direct function tests. Changes to owner data also require authorization, withdrawal and deletion regression cases. User-interface changes need rendered desktop and narrow-screen checks.

## Change evidence

Keep PR titles and descriptions free of maintainer names, personal email addresses and local home paths, including copied terminal output. `scripts/check-pr-privacy.mjs` is the checker (`pnpm test:pr-privacy` tests it). With no hosted CI, nothing runs it automatically. It reports locations without printing matched values, and cannot anonymize account handles, historical commits, attachments or deployment metadata.

A change (PR or direct merge) identifies its issue, observable outcome, changed modules, preserved compatibility, tests run, checks not run, known failures, and rollback. Test counts from an earlier PR or another commit are not evidence for the current diff. A work log records activity; a release needs an inspectable result.

Keep the [documentation index](docs/README.md) current. Product decisions, architecture, runbooks and dated verification records have different jobs. Historical research stays available but does not silently override a newer accepted decision.

## Release

A merge can trigger deployment. Opening a PR is not release authorization. Follow the [release runbook](docs/runbooks/release.md); leave existing checks, secrets, repository protections and production unchanged unless the assignment specifically authorizes those actions.
