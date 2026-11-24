# Release and recovery

A branch, merge, deployment and public verification are separate steps. Never mark a capability live from a commit alone.

## Before merge

Record the reviewed head/base SHAs and inspect the complete diff. There is no hosted CI: `pnpm verify` on the reviewed head is the release gate, and Vercel deploys `main` when it moves. It covers lint, typecheck, unit/contract tests, coverage, production build, emulator rules and relevant browser journeys. Use the pinned lockfile. A targeted success does not excuse a failed full release gate. Existing failures are recorded with provenance, not hidden by baseline changes or disabled assertions.

Review owner/public data boundaries, source attribution, migrations, rollback and runtime configuration. A new external source also needs an approved acquisition path and redistribution terms. Public MCP additions need a protocol test and a production tool-list/call check after deployment.

## How releases work now

GitHub Actions is retired. There are no workflows in this repository.

- **Gate.** The git hooks in `lefthook.yml` run on commit and push. Run `pnpm verify` before merging anything to `main`; a red gate blocks the merge.
- **Deploy.** Vercel's Git integration deploys every push to `main` to production. Other branches don't deploy: `vercel.json` sets `git.deploymentEnabled` to `main` only, because builds are most of the Vercel bill. The Vercel build is `scripts/vercel-build.mjs`. By default it runs only `pnpm build` (`scripts/verify-env.mjs` and `next build`, which still typechecks): the pre-push hook already ran typecheck, lint and the unit suites, and Vercel bills build CPU minutes, so rerunning them doubled every deploy (on 10/28 builds were ~79% of the Vercel bill). The project's build machine is pinned to Standard; elastic selection had moved it to the 30-core Turbo machine. A `--no-verify` push therefore deploys untested code: don't do that. To make the deploy a gate again, set `BUFFALO_DEPLOY_GATE=full` in Vercel. The build then runs typecheck, lint, script tests and every web and package unit test (in an environment stripped of production secrets) before `pnpm build`, skips the tests when only the refresh's snapshot files changed, and runs only related tests on previews. Those shortcuts need `VERCEL_GIT_PREVIOUS_SHA`, which Vercel exposes because `vercel.json` sets `ignoreCommand: "exit 1"` (always build). Any failure fails the deployment, and Vercel keeps serving the last good one. Preview the decision locally with `node scripts/vercel-build.mjs --plan`, or run the whole thing with `pnpm build:vercel`.
- **Deploy alarm.** The daily `/api/cron/data-freshness` check also compares the running deployment's `VERCEL_GIT_COMMIT_SHA` with `main` on GitHub. When main has carried undeployed commits for more than 3 hours (or production runs a commit that isn't on main) it emails `ADMIN_EMAILS`, at most once per 20 hours, and answers 503. It reads the private repository with `DEPLOY_WATCH_GITHUB_TOKEN` (fine-grained, read-only Contents on this repository), else `REFRESH_GITHUB_TOKEN`; without either the response says `deploy: unchecked`. The refresh is the second alarm: it fails, with an email, when the live API doesn't serve the new snapshot within 30 minutes of the push.
- **Data refresh.** `scripts/refresh-data.sh` is the daily jobs and events refresh. It works like this:
  1. It collects jobs and events, then validates the snapshots. That includes a unit-test pass over the new data, and any failure stops the publish.
  2. With `SNAPSHOT_SOURCE=storage` (the current setting), it publishes them to Cloud Storage and calls `VERCEL_DEPLOY_HOOK_URL`. With `bundled`, it commits them to `main` instead. A new monthly jobs edition is always committed to `main` as code.
  3. It waits until the live API serves the new snapshot.
  4. It sends saved-search digests to Builders and to confirmed email-only subscribers (`alertEmailSubscriptions`), through Resend when `RESEND_API_KEY` is set and SMTP otherwise. `UNSUBSCRIBE_SECRET` must match the value on Vercel.

  In storage mode, the `src/data/*.json` files in git are stale; see the [codebase map](../architecture/codebase.md). Two runners call the refresh, and exactly one is active:
  - **Mac** (default, the active runner as of 11/2): `scripts/refresh-data-local.sh` runs at 7:17 AM via launchd. Install it with `scripts/install-refresh-schedule.sh`, and rerun that after changing the wrapper, never during a refresh. It works in its own checkout under `~/.buffalo-projects/refresh`. Secrets live in `~/.config/buffalo-projects/refresh.env`, and logs in `~/Library/Logs/buffalo-projects/`. A failure shows a macOS notification.

    Don't build `refresh.env` from `vercel env pull`. Vercel's sensitive variables come back as the literal `[SENSITIVE]`, and from 10/28 to 11/2 that silently broke every refresh email. The wrapper now warns at startup, and the mailer refuses placeholder values.
  - **Vercel Sandbox**: Vercel Cron calls `/api/cron/refresh` at 11:17 UTC. With `REFRESH_RUNNER=sandbox` it starts a Sandbox on `main`, runs the same script with production's environment, and returns. The job calls `/api/cron/refresh/complete` at the end so production stops the VM; otherwise the session timeout does.
  - **Guards** (`apps/web/src/ops/refreshRunner.ts`): `REFRESH_RUNNER` (`mac` or `sandbox`, default `mac`) is read on both sides. The cron records the configured runner in `systemState/refreshLease` every day, and a runner the cron didn't name stands down; if the cron stops recording for 48 hours the Mac takes over again. A Firestore lease (90 minutes, or the sandbox timeout plus 10) stops overlapping runs, and a success in the last 6 hours stops a second push. `--force` skips the last two checks for a manual run, never an active lease.
  - **Records and alerts.** Every run writes `refreshRuns/<run id>` (status, summary, last 20 KB of log, sandbox CPU time) and emails `ADMIN_EMAILS` when it fails or when it finds an earlier run that never finished. Jobs and events are independent: when one source's refresh fails, the other is still validated and published, and the run ends as a failure whose record and email name the failed source (`failedSources`), say whether the other was published, and carry the failed step's own output. The 15:00 UTC data-freshness check stays the backstop.
- **Run it by hand** with `launchctl kickstart gui/$(id -u)/com.buffaloprojects.refresh`, or run `scripts/refresh-data-local.sh --no-push` to refresh without publishing (add `--force` if today's refresh already succeeded).
- **Search engine notifications.** Once the live API serves the new snapshot, the refresh runs `pnpm --filter @buffalo/web search:notify --base=HEAD~1` (`apps/web/scripts/notify-search-engines.ts`). It compares the previous and new published data the way the sitemap does. Google's Indexing API gets `URL_UPDATED` for new or changed job pages that carry JobPosting data, newest first, then `URL_DELETED` for job pages that closed or stopped being indexable, at most 200 per run (Google's default daily quota). IndexNow (Bing, Yandex and others; Google ignores it) gets one batch of every changed job, collection and event page. A missing credential skips that engine with one log line, and a failed notification never fails the refresh. `--dry-run` prints what would be sent; `--backfill` announces every current page once (run it on consecutive days to work through the Google quota).

### Search engine notification setup (one time)

Variables, in `~/.config/buffalo-projects/refresh.env`:

- `GOOGLE_INDEXING_SERVICE_ACCOUNT_BASE64`: the service account key JSON, base64-encoded (`base64 -i key.json | tr -d '\n'`).
- `INDEXNOW_KEY`: 8 to 128 characters of letters, digits and dashes (`uuidgen | tr -d '-' | tr 'A-F' 'a-f'`). Set the same value as a Vercel production environment variable so `https://buffaloprojects.com/indexnow-key.txt` serves it; until it does, the route 404s and submissions are skipped.

Steps:

1. In Google Cloud, create or pick a project, enable the **Web Search Indexing API** (`indexing.googleapis.com`), create a service account with no project roles, and download a JSON key for it.
2. In Search Console, open the `sc-domain:buffaloprojects.com` property, then Settings, Users and permissions, and add the service account's `client_email` as an **Owner**. Without Owner the API returns 403 and the run stops after the first request.
3. Generate the IndexNow key, add it to Vercel production and redeploy, and confirm `/indexnow-key.txt` returns it.
4. Add both variables to `refresh.env`, then check with `pnpm --filter @buffalo/web search:notify --dry-run` and a first real run (`--backfill` to announce the existing backlog).

The Indexing API is officially supported only for JobPosting and livestream pages, so the script never sends other pages to Google; those rely on the sitemap and IndexNow.

### Send switches on Vercel

Each is off unless set to `1` in Vercel production, and each needs mail configured (`RESEND_API_KEY`, or SMTP). Turning one on means the product emails people outside the team, so it is the maintainer's call.

- `EMPLOYER_REPLY_EMAILS`: the first ask about a listed role emails the Organization's reply link to whoever holds its page. Off, the link is still made and shows in the admin tab "Employer replies".
- `PROJECT_INVITE_EMAILS`: an owner's Project invite also emails its link to the address they typed. Off, the invite is still made and the owner gets the link once to share by hand.
- `ORGANIZATION_CLAIM_EMAILS`: when an operator approves or rejects a request to keep an Organization's page, the claimant is also emailed the outcome. Off (the default), nothing is sent; the claimant sees it on the page and on their Team either way.
- `WAITLIST_EMAILS`: joining the profiles waitlist emails a confirmation with a signed leave link (`/beta/leave/<token>`), and being let in emails "you're in" once per person, even if the admission is undone and made again (`waitlist/notices.ts`). The leave link is signed with `UNSUBSCRIBE_SECRET`, so that must be set too; without it the confirmation is not sent. Off, joining and admitting work the same and nothing is sent.

## Gotchas

- **Green locally is not green on Vercel.** `pnpm verify:quick` never runs `next build`, so prerender errors show up only on Vercel (10/20: production served an old build for eight merges after `app/loading.tsx` was deleted). Runtime-only crashes pass every local check (11/18: jsdom loaded in a read path and `/api/jobs` returned 500). After a merge, confirm the production deployment reaches READY, then load `/api/jobs?limit=1` and one `/jobs/<slug>` on it.
- **Build with live data to reproduce build problems.** Big snapshots are read from disk (`apps/web/src/data/bundledSnapshots.ts`), never imported, and job pages render on demand: statically importing the live snapshot ran Vercel builds out of memory from 11/6 to 11/9. Source `refresh.env`, set `SNAPSHOT_SOURCE=storage` and build in a clean `git archive` copy.
- **A local `next build` rewrites `apps/web/src/data/job-redirects.json`.** Restore it before pushing, or the middleware redirect test fails pre-push.
- **The pre-push hook typechecks and lint-scans the working tree, untracked files included,** so another session's work in progress can block your push. Verify your commit in a clean `git archive` copy, then push with `LEFTHOOK=0`.
- **Don't add a build step that skips docs-only commits.** The deploy alarm fires when production trails `main` for 3 hours.

## Deployment authorization

Only an authorized maintainer merges to `main`, because merging deploys. Never copy credentials into issues or prompts, print tokens, repair access by granting broader scopes, or push an unrelated unreleased branch to `main` as an incident shortcut.

Verify the target project/domain, the intended application SHA and expected data snapshot timestamp. A working homepage is insufficient: inspect the affected route, API and MCP output. Record whether the verified endpoint is preview or production.

## Rollback

Record the last verified application release and source snapshot separately. Revert only the reviewed change or restore a known-good deployment under release authorization. Do not delete owner data or overwrite a newer source observation to hide a failure. An old snapshot served during recovery must retain its real timestamp and stale status.

A release report states what changed, what passed, what failed, what remains unavailable, and which concrete public behavior was verified. Historical test counts and manually reviewed code are not substitutes for that report.
