# Founder ops status

`pnpm status` gives one read-only answer to "is anything broken, and what is waiting on me?" It never deletes, merges, pushes or changes the refresh setup. The only remote write-adjacent action is `git fetch origin main`, so merge checks see the current `main` (skip it with `--no-fetch`).

```
pnpm status           # summary: red, warnings, waiting on you, numbers
pnpm status --json    # the full snapshot
pnpm status --quiet   # print only red items
```

Every run saves `~/Library/Logs/buffalo-projects/status/status-YYYY-MM-DD.json` and `latest.json`. Dated files are kept, so day-over-day history builds up. The command exits 1 when anything is red.

Code: `scripts/status/` (`collect.mjs` probes, `parse.mjs` pure parsers, `render.mjs` summary). Tests: `pnpm test:status`.

## What it checks

Each section runs on its own. A probe that fails reports `unknown` with the reason and the others still run.

| Section | Source | Red when |
|---|---|---|
| Refresh | newest `refresh-*.log` per day, the jobs/events reports, `data-triage.json` | no log for 30h; the run stopped (`aborted`); a pipeline reported failure; **a step failed while the run still said done** (for example `ERR_PNPM` in the digest step on 10/16 to 10/18); jobs validation errors |
| Freshness | last `chore(data): refresh` commit on `origin/main`, `/api/health?deep=1`, `/api/jobs?limit=1` | data commit or live snapshot older than 36h (same limit as `apps/web/src/ops/dataFreshness.ts`); health not `ok` |
| Production | Vercel API, latest production deployment | deployment `ERROR` or `CANCELED` |
| Waiting on you | `gh pr list`, local branches, `git worktree list` | never red; listed for action |
| Owed setup | key names in `~/.config/buffalo-projects/refresh.env` | `TYPESAFE_API_KEY` or `FIREBASE_SERVICE_ACCOUNT_BASE64` missing |
| Trust | newest `founder/trust/audit-*.md` in the main checkout | headline error rate 25% or higher (warn at 10%, or when the audit is over 14 days old) |
| Usage | `search-demand.json`; GA4 and Firestore are stubs marked `not wired` | never red |

Warnings (not red) also cover: a degraded step such as the digest rendering without mail credentials, retained or degraded sources, and an installed refresh script that differs from `scripts/refresh-data-local.sh` on `main`.

The refresh step parser treats `ERR_PNPM_*`, `ELIFECYCLE`, `Command failed with exit code N`, a refused commit, a failed search-engine notification, and a public API that serves a different snapshot than expected as failures. Test output that merely contains `Error:` is not a failure.

**Secrets.** Owed setup reads key names only. Values are never printed, logged or written to the status JSON.

**Production.** Needs `VERCEL_TOKEN` in the environment (read from env only). Create a token at https://vercel.com/account/tokens, then `export VERCEL_TOKEN=...` in your shell profile. Without it the section reports `unknown` with this instruction. Project and team IDs come from `.vercel/project.json`.

**Safe to prune.** A worktree is listed as safe only when it is not the main checkout, not locked, has no uncommitted or untracked files, has not been used in the last 24 hours (by its HEAD reflog: last checkout, commit or reset; so a worktree just created from `main` for new work is kept), and its HEAD is on `origin/main` (or its branch's PR merged). Anything unreadable counts as unsafe. To act on the list, run `git worktree remove <path>` per entry yourself; for merged local branches, `git branch -d` (lowercase `-d` refuses unmerged work).

**Repository.** The status reads the main checkout even when run from a linked worktree. Set `BUFFALO_STATUS_REPO` to point it elsewhere.

## Optional: notification at the end of the daily refresh

`scripts/status/notify.mjs` runs the same collection, saves the snapshot, and shows a macOS notification: the red count as the title and the first red item as the message. It never fails its caller. Try it with `node scripts/status/notify.mjs --dry-run`.

To turn it on, add this one line to `~/.buffalo-projects/refresh-data-local.sh`, directly after `step "Done: $summary"` and before the failure check (the script is already inside its refresh checkout, which has `scripts/status/` once this is on `main`):

```bash
BUFFALO_STATUS_REPO="$HOME/Desktop/Buffalo-Projects" node scripts/status/notify.mjs || true
```

The installed copy differs from the repository version, so edit the installed file, or apply the same line to `scripts/refresh-data-local.sh` and reinstall with `scripts/install-refresh-schedule.sh`. Neither the launchd job nor the refresh script is changed by this PR.

## Measuring use

`pnpm status` doesn't cover these yet. Re-measure each one fresh before you report a number.

| What | How |
|---|---|
| Search impressions, clicks, position (28 days) | `seo gsc --site=buffaloprojects.com` |
| Users, sessions, outbound clicks, key events | GA4 property 549898046. Consent gating undercounts, and 10/16 is a series break (key events were marked that day). |
| Accounts, Projects, WorkEntries, vouches | Firestore `builders`, collection groups `projects` and `workEntries`, `vouches` |
| Org claims, alert subscribers | `organizationClaimRequests`, `alertEmailSubscriptions`, collection group `savedSearches` |
| Server-side outbound clicks | `outboundClicks`. About 80x GA4's count and bot filtering is unverified, so it is not a people count. |
| Outside MCP use | `pnpm --filter @buffalo/web mcp:usage [--since 30d]`. Raw `/mcp` request counts are mostly our own Codex handshakes; count tool calls by other callers. |
| Live jobs and sources | `/api/jobs?limit=1`, the `coverage` field |
| Upcoming events | `/api/events/mcp` `search_events`, `totalMatching` |
| Published-job error rate | `apps/web/src/data/reports/jobs-accuracy-history.json` ([audit](jobs-accuracy-audit.md)) |
| Production runtime errors | Vercel `get_runtime_errors` |
