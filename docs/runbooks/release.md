# Release and recovery

A branch, merge, deployment and public verification are separate steps. Never mark a capability live from a commit alone.

## Before merge

Record the reviewed head/base SHAs and inspect the complete diff. There is no hosted CI: `pnpm verify` on the reviewed head is the release gate, and Vercel deploys `main` when it moves. It covers lint, typecheck, unit/contract tests, coverage, production build, emulator rules and relevant browser journeys. Use the pinned lockfile. A targeted success does not excuse a failed full release gate. Existing failures are recorded with provenance, not hidden by baseline changes or disabled assertions.

Review owner/public data boundaries, source attribution, migrations, rollback and runtime configuration. A new external source also needs an approved acquisition path and redistribution terms. Public MCP additions need a protocol test and a production tool-list/call check after deployment.

## How releases work now

GitHub Actions is retired. There are no workflows in this repository.

- **Gate.** The git hooks in `lefthook.yml` run on commit and push. Run `pnpm verify` before merging anything to `main`; a red gate blocks the merge.
- **Deploy.** Vercel's Git integration deploys every push to `main` to production, and every other branch to a preview. The Vercel build runs `scripts/verify-env.mjs` first and refuses to ship without the required production variables.
- **Data refresh.** `scripts/refresh-data-local.sh` runs the daily jobs and events refresh on a maintainer's Mac at 7:17 AM (install with `scripts/install-refresh-schedule.sh`). It works in its own checkout under `~/.buffalo-projects/refresh`, validates the snapshots, commits them to `main`, waits until the live API serves the new snapshot, then sends saved-search digests. Secrets live in `~/.config/buffalo-projects/refresh.env`. Logs are in `~/Library/Logs/buffalo-projects/`. A failure shows a macOS notification.
- **Run it by hand** with `launchctl kickstart gui/$(id -u)/com.buffaloprojects.refresh`, or run the script directly with `--no-push` to refresh without publishing.

## Deployment authorization

Only an authorized maintainer merges to `main`, because merging deploys. Never copy credentials into issues or prompts, print tokens, repair access by granting broader scopes, or push an unrelated unreleased branch to `main` as an incident shortcut.

Verify the target project/domain, the intended application SHA and expected data snapshot timestamp. A working homepage is insufficient: inspect the affected route, API and MCP output. Record whether the verified endpoint is preview or production.

## Rollback

Record the last verified application release and source snapshot separately. Revert only the reviewed change or restore a known-good deployment under release authorization. Do not delete owner data or overwrite a newer source observation to hide a failure. An old snapshot served during recovery must retain its real timestamp and stale status.

A release report states what changed, what passed, what failed, what remains unavailable, and which concrete public behavior was verified. Historical test counts and manually reviewed code are not substitutes for that report.
