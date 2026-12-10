# Operations

How Buffalo Projects is released, refreshed, watched and kept true. Safeguards (merging deploys, Secret Manager holds the env values, `src/data/*.json` is not live, shared checkout) are in [AGENTS.md](../AGENTS.md#safeguards). Domain ownership and data flow are in [architecture](architecture.md). Run every `pnpm` command through `mise exec --` so it uses the pinned Node.

## Release

CI (`.github/workflows/ci.yml`) runs the release gate on every PR, sized to the change by `scripts/ci-tier.mjs`. A prose-only PR runs nothing. A small app change runs the fast checks (`pnpm check`) and the unit tests whose imports reach a changed file, in a few minutes. Dependencies, config, contracts, data, an added or removed route, or more than 30 files get the full tier: fast checks, the deep checks, every unit test in three shards, changed-file coverage (report-only) and production build plus E2E, in parallel. The one required check is `gate`, so auto-merge waits for whatever the tier ran. Main is not rerun on merge; a nightly full run catches anything the fast lane let through. App Hosting rolls out every push to `main` on its own, and keeps the previous rollout when a build fails (see Deploy).

`mise exec -- pnpm ship -m "type(scope): what" -- <paths>` is the whole path: it commits only those paths, pushes (pre-push typechecks and runs the launch-surface and route-layout checks), opens the PR with a privacy scan of its text and turns on auto-merge. When CI passes GitHub merges, App Hosting builds and rolls out the merge commit, and `.github/workflows/deploy.yml` waits for that rollout to succeed and smoke-tests the live site. Nobody runs `firebase deploy` or watches a rollout by hand; merged is shipped once `deploy.yml` is green.

### Gate

| Step                              | What runs                                                                                                                                                          |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| pre-commit (`lefthook.yml`)       | ESLint, design-system lint, the anti-slop ratchet and Prettier, on staged files                                                                                    |
| pre-push (`scripts/pre-push.mjs`) | typecheck only; CI runs lint and tests on the PR                                                                                                                   |
| `scripts/check`                   | the fast gate: ratchets, design-system lint, architecture boundaries, script tests (`--full` adds `pnpm verify:quick`)                                             |
| `pnpm verify:quick`               | typecheck, lint, script and unit tests, no coverage and no build. The working loop                                                                                 |
| CI / `pnpm verify`                | the release gate: production dependency audit, `pnpm check:deep`, changed-file coverage against `origin/main`, production build, public and analytics Chromium E2E |
| nightly (`hygiene.yml`)           | `pnpm check:hygiene`: knip and depcheck. Dead code and unused dependencies never hold a release                                                                    |

- CI runs `node scripts/verify.mjs --no-audit --no-deep --no-coverage --strict` for the production build and, in a separate report-only job the gate doesn't wait on, E2E. `--strict` turns any `SKIP` into a failure. The dependency audit is not part of the PR gate, so a new upstream advisory can't block unrelated work; run `pnpm audit --prod` when touching dependencies.
- Locally, `pnpm verify` needs network (audit), Java 21 (Firestore emulator) and Playwright Chromium. A step missing its infrastructure prints `SKIP`; a skip is a check not run.
- Narrow or continue a run with `--no-audit`, `--no-deep`, `--no-coverage`, `--no-build`, `--no-e2e`, `--keep-going`, `--strict`.
- `LEFTHOOK=0` skips the hooks in an emergency. It never skips `pnpm verify`.
- Review owner/public data boundaries, source attribution and rollback before merging. A new external source needs an approved acquisition path and redistribution terms. A public MCP addition needs a protocol test and a production tool-list check after deploy.
- Never record test counts from another commit as evidence. Existing failures are recorded with provenance, not hidden by editing a baseline.

### Deploy

Production is Firebase App Hosting: backend `web`, `us-central1`, project `buffalo-projects-4ca32`. DNS is on Cloudflare.

- `apphosting.yaml` at the repository root is the App Hosting config. The backend's root is the repository, because the Next.js adapter wants a lockfile beside the app; the build is `pnpm run build` and the server is Next's standalone output via `apps/web/scripts/start-standalone.mjs`.
- Every value lives in Secret Manager under its env name; `apphosting.yaml` only names it. To change one: `gcloud secrets versions add NAME --data-file=-`, then roll out. A new secret also needs `firebase apphosting:secrets:grantaccess NAME --backend web`.
- The backend is connected to GitHub (Developer Connect connection `apphosting-github-2`, repository link `rhinehart514-buffalo-projects`) and automatic rollouts follow `main`: a merge deploys with no one running anything. A manual rollout of a commit is `firebase apphosting:rollouts:create web --git-commit <sha>`. The daily refresh still uploads source with `firebase deploy --only apphosting:web` after it publishes a snapshot, because jobs are baked into the build; it writes the commit to `.build-sha` first, so `/api/health` reports it.
- `deploy.yml` confirms each rollout: on every push to `main` it reads the App Hosting API until the rollout of that commit succeeds (failing if it fails), then runs `scripts/verify-live.mjs`. It reads the API keylessly through the `github` workload identity pool, which trusts only this repository's `main`, as the read-only `github-deploy@` account. Its runs are GitHub's record of what reached production.
- pnpm overrides live in `pnpm-workspace.yaml`, and the root `package.json` keeps an empty `dependencies`: App Hosting rewrites `package.json` before installing, which drops the `pnpm` field and turns a missing `dependencies` into null.
- The App Hosting build runs no tests; the PR's CI already did. A small-tier PR skips the production build in CI, so a build break would first show as a failed App Hosting build: the previous rollout stays live and `deploy.yml` goes red.
- Crons are Cloud Scheduler jobs, defined in `scripts/schedule-crons.sh` (UTC schedules, bearer `CRON_SECRET` from Secret Manager). A new job is created paused; rerunning the script updates jobs in place and never resumes one; `--resume` turns every job on. A failed attempt is retried with backoff (nightly jobs 5 times over about two hours, the hourly one twice), and every cron route is safe to call twice. The [cron alarm](#cron-alarm) catches what retries don't.
- Google costs stay near the free tier on purpose. The server is billed per second it is awake, so public reads are answered by the edge cache (see Edge shield) and share images are cached like their pages. App Hosting's image repository (`firebaseapphosting-images`) keeps the five newest builds and deletes anything older than six hours, so rolling back further means rebuilding from the commit. Budget alerts on the billing account email at $1 and at $10 for this project; nothing caps spend automatically.
- Rate limits read the client from `x-fah-client-ip` on App Hosting (`proxyAddress.ts`).

### Edge shield

`edge/shield.mjs` is a Cloudflare Worker on `buffaloprojects.com/*`. Every request goes straight to App Hosting; a public GET that answers 200 is copied into the R2 bucket `buffalo-saved-pages` at most every six hours. When the origin answers 5xx, times out or refuses the connection, the Worker serves that saved copy: HTML with a banner naming when it was saved, JSON and assets with an `x-buffalo-saved-at` header. Only source-backed public paths (`PUBLIC_PREFIXES`, `PUBLIC_FILES`: jobs, events, organizations, the static site) are ever saved; builder, project and share-link pages are not, so a withdrawal or deletion can never come back from a copy. A request with a cookie or authorization header, or a response that sets a cookie or says `private`/`no-store`, is never saved or served from a copy, and an origin 404, 410 or 403 deletes the page's copy. It exists so a Google-side failure (billing, a bad rollout, a regional outage) leaves the public site readable instead of a bare 503.

It is also the edge cache, because App Hosting bills per second of server time. A public GET the origin itself marks shareable (`s-maxage`, or `public` and `immutable`) is kept in Cloudflare's cache and answered there for up to an hour (`EDGE_MAX_TTL_S`), so a deploy, a data refresh or an opt-out shows within the hour, the same window App Hosting's CDN already allows. `/_next/static` is kept for its full immutable life whatever cookie comes with it. A request with `__session` or `buffalo-auth`, an `authorization` header, or Next's RSC navigation headers or `_rsc` param always goes to the origin; analytics cookies don't count, since they change nothing the server renders. A response that is `private`, `no-store` or sets a cookie is never kept. A page that must not sit at the edge says so in its own `Cache-Control`.

It runs on the Workers free plan (100,000 requests a day, R2 free tier). One-time setup, from `edge/`:

1. `npx wrangler@4 login`, then `npx wrangler@4 r2 bucket create buffalo-saved-pages`.
2. In Cloudflare DNS, switch the `buffaloprojects.com` record to Proxied, and set SSL/TLS to Full (strict). App Hosting's certificate stays the origin certificate.
3. `npx wrangler@4 deploy`.
4. In Workers Routes, set the route's request-limit failure mode to Fail open, so going over the free limit passes traffic straight to the origin instead of erroring.

Check it: `curl -sI https://buffaloprojects.com/jobs` answers; a page only shows the banner while the origin is failing. Edge caching is per Cloudflare location, so a cold location still asks the origin once per page an hour. Turn it off by deleting the route or switching the DNS record back to DNS only.

### Deploy alarm

On. Every build bakes the deployed commit in from `.build-sha` (`next.config.mjs`), `/api/health` reports it as `sha`, and the daily `/api/cron/data-freshness` check (`ops/deployLag.ts`) compares it with `main` on GitHub and emails `ADMIN_EMAILS` when `main` carries undeployed commits for more than 3 hours. A build deployed without `.build-sha` reports `deploy: unchecked`.

The refresh is the alarm that works: it fails with an email if the live API doesn't serve the new snapshot within 30 minutes of publishing.

### Cron alarm

`.github/workflows/crons.yml` runs `scripts/check-crons.mjs` at 12:30 and 22:00 UTC. It reads Cloud Scheduler's record of every job in `scripts/schedule-crons.sh` and fails, so GitHub emails the owner, when a job's last attempt failed after its retries, it missed its last scheduled run by 10 minutes, it is paused, or it is missing. `pnpm status` shows the same verdicts under Crons. A `data-freshness` failure can also mean stale data or deploy lag: that route answers 503 when either alarm is up.

- Run it by hand: `node scripts/check-crons.mjs` (local gcloud login). Rerun a failed job: `gcloud scheduler jobs run <name> --location=us-central1 --project=buffalo-projects-4ca32`.
- The workflow signs in like `deploy.yml`, as `github-deploy@`, which needs `cloudscheduler.jobs.list` and nothing more. The one-time grant is a custom role holding `cloudscheduler.jobs.list` and `cloudscheduler.jobs.get` (not `roles/cloudscheduler.viewer`, whose full view includes the job's bearer header). Until it's granted the workflow fails with a 403 that says so.

### Mail alarm

`hi@buffaloprojects.com` is the public contact and security address. Cloudflare Email Routing (the zone's DNS is on Cloudflare) forwards it, and every other apex address, to the owner's inbox. The site's own mail sends from `mail.buffaloprojects.com` through Resend and doesn't depend on it.

`.github/workflows/mail.yml` runs `scripts/check-mail.mjs` daily at 13:40 UTC and fails, so GitHub emails the owner, when the apex MX stops pointing only at Cloudflare, SPF isn't exactly one record that includes Cloudflare, the Cloudflare or Resend DKIM key or the DMARC record goes missing, Resend's bounce path (`send.mail`) loses its MX, or the registration expires within 60 days. Each red line names the fix. Run it by hand with `node scripts/check-mail.mjs`; it needs no credentials.

### Verify after deploy

Merged is not shipped until `deploy.yml` is green for the merge commit: it proves `/api/health` serves that commit and that `/api/jobs?limit=1`, `/jobs`, one `/jobs/*` page and MCP `tools/list` answer. A timeout or 502-504 from a cold instance gets three tries in about 90 seconds; any other failure fails at once. `pnpm verify:live` runs the same smoke by hand. Check by hand only the route, API or MCP output the change itself touched.

Record the SHA you verified and whether it was preview or production. A release report says what changed, what passed, what failed, what is unavailable, and which public behavior was checked.

### Rollback

- Revert only the reviewed change, or roll out a known-good commit (`firebase apphosting:rollouts:create web --git-commit <sha>`). Record the last verified release and source snapshot separately.
- Never delete owner data or overwrite a newer source observation to hide a failure. A stale snapshot served during recovery keeps its real timestamp and stale status.
- Never copy credentials into issues or prompts, or widen scopes to repair access.

### Gotchas

- Local green is not production green. `verify:quick` never runs `next build`, so prerender errors and runtime-only crashes (jsdom loaded in a read path returned 500 from `/api/jobs`) show up only after deploy.
- To reproduce a build problem with live data, source the refresh env file, set `SNAPSHOT_SOURCE=storage` and build in a clean `git archive` copy. Snapshots are read from disk, never imported (a static import ran the build out of memory).
- A local `next build` rewrites `apps/web/src/data/job-redirects.json`. Restore it before pushing or the middleware redirect test fails pre-push.
- The pre-push hook scans the working tree, untracked files included, so another session's work can block your push. Verify in a clean `git archive` copy, then push with `LEFTHOOK=0`.

### Send switches

Each is off unless set to `1` in production (Secret Manager), and each needs mail configured (`RESEND_API_KEY`, or SMTP). Turning one on emails people outside the team, so it is the maintainer's call.

| Env name                    | What it sends                                                                                                                                                   | Default |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| `EMPLOYER_REPLY_EMAILS`     | The first ask about a listed role emails the Organization's reply link to whoever holds its page. Off, the link still shows in the admin tab "Employer replies" | off     |
| `PROJECT_INVITE_EMAILS`     | A Project invite also emails its link to the typed address. Off, the owner gets the link once to share by hand                                                  | off     |
| `ORGANIZATION_CLAIM_EMAILS` | The claimant is emailed when a claim is approved or rejected. Off, they see it on the page and their Team                                                       | off     |
| `BUFFALO_INBOX_ENABLED`     | Not a send: turns the [Inbox](#inbox) on                                                                                                                        | off     |

## Refresh

`scripts/refresh-data.sh` is the daily jobs and events refresh.

1. Collect jobs and events, then validate the snapshots, including a unit-test pass over the new data. Any failure stops the publish.
2. Publish. With `SNAPSHOT_SOURCE=storage` (current) it writes to Cloud Storage and redeploys `main` with an App Hosting rollout of `APPHOSTING_BACKEND`, which storage mode requires (the runner's gcloud credentials). With `bundled` it commits the snapshots to `main`. A new monthly jobs edition is always committed as code. In storage mode the `src/data/*.json` files in git are stale.
3. Wait until the live API serves the new snapshot.
4. Notify search engines (below).
5. Send saved-search digests to Builders and confirmed email-only subscribers (`alertEmailSubscriptions`), through Resend when `RESEND_API_KEY` is set, SMTP otherwise, only once production serves the new snapshot. Each send carries an idempotency key per recipient and digest window, so a rerun within 24 hours never mails the same digest twice. A failed send or record fails the run and its alert email without skipping the steps after it. `UNSUBSCRIBE_SECRET` must match production's.

A source that fails keeps its previous postings for 5 days (`MAX_RETAINED_SOURCE_AGE_DAYS`), then they are removed as `evidence-too-old`.

### Runner and guards

The refresh runs on a maintainer's Mac: `scripts/refresh-data-local.sh`, 7:17 AM from a local launchd job. Install with `scripts/install-refresh-schedule.sh` (rerun after changing the wrapper, never mid-refresh). It works in its own checkout, reads secrets from a local `refresh.env`, and runs `scripts/refresh-data.sh --runner=mac`. A failure raises a macOS notification.

Build `refresh.env` from Secret Manager (`gcloud secrets versions access latest --secret=NAME`). A value copied from a host's env download can be a placeholder like `[SENSITIVE]`, which once silently broke every refresh email for five days. The wrapper warns at startup and the mailer refuses placeholders.

Guards live in `apps/web/src/ops/refreshRunner.ts`:

- A Firestore lease (`systemState/refreshLease`, 90 minutes) blocks overlapping runs. A success in the last 6 hours blocks a second push. `--force` skips the second check, never an active lease.

### Run by hand

```sh
launchctl kickstart gui/$(id -u)/com.buffaloprojects.refresh   # the installed job
scripts/refresh-data-local.sh --no-push                        # refresh without publishing
scripts/refresh-data-local.sh --no-push --force                # even if today's already succeeded
pnpm jobs:refresh                                              # jobs only
pnpm events:refresh                                            # events only (EVENTS_SOURCE_PAGES=off skips page reads)
pnpm data:triage                                               # what needs attention
```

Pulling the published snapshots (storage mode) retries four times, waiting 1, 2 and 4 minutes, so a network blip or a brief Cloud Storage error doesn't cost the day. If it still fails the run stops before collecting anything, and the summary names the cause: billing disabled on the Google Cloud project, expired runner credentials, no bucket access, or the network. Fix that, then kickstart the job.

`--accept-growth` and `--accept-drop` on the local wrapper override the snapshot size guards. Do not use them to make a failing run pass.

### Records and alerts

- Every run writes `refreshRuns/<run id>` (status, summary, last 20 KB of log) and emails `ADMIN_EMAILS` on failure, or when it finds an earlier run that never finished.
- Jobs and events are independent. If one fails, the other is still validated and published, and the run ends as a failure naming `failedSources`, whether the other published, and the failed step's output.
- The 15:00 UTC `data-freshness` check is the backstop.

### Search engine notification

After the live API serves the new snapshot, the refresh runs `pnpm --filter @buffalo/web search:notify --base=HEAD~1`. It diffs previous and new data the way the sitemap does.

- Google's Indexing API gets `URL_UPDATED` for new or changed job pages with JobPosting data (newest first), then `URL_DELETED` for closed ones, at most 200 per run. It is never sent other page types.
- IndexNow (Bing, Yandex, others) gets one batch of every changed job, collection and event page.
- A missing credential skips that engine. A failed notification never fails the refresh.
- `--dry-run` prints what would be sent. `--backfill` announces every current page once; run it on consecutive days to work through the Google quota.

One-time setup, env names in `refresh.env`: `GOOGLE_INDEXING_SERVICE_ACCOUNT_BASE64` (service account key JSON, base64) and `INDEXNOW_KEY` (8 to 128 letters, digits, dashes; also set in production so `/indexnow-key.txt` serves it).

1. In Google Cloud, enable the Web Search Indexing API and create a service account with no project roles.
2. In Search Console, add its `client_email` as an **Owner** of the `sc-domain:buffaloprojects.com` property. Without Owner the API returns 403.
3. Add the `INDEXNOW_KEY` to production (Secret Manager, named in `apphosting.yaml`), roll out, and confirm `/indexnow-key.txt` returns it.
4. Check with `pnpm --filter @buffalo/web search:notify --dry-run`, then a first real run.

## Project record migration

`apps/web/scripts/project-record-migrate.ts` moves the legacy builder records (Projects, Grid ties, work entries, checks, hand-offs) into the project record through `projectRecord/store.ts`. Logic in `projectRecord/migrate.ts`; emulator journey in `tests/projectRecord/migration.integration.test.ts` (`pnpm --filter @buffalo/web test:record`).

- Without `--apply` it only reads and prints the plan against what the record holds. It never publishes anything: entries that were public arrive private for their owner to publish again.
- It decides nothing a person should: placeholder names, job titles and a source on two projects become question loops. Pass `--decisions <file>` with `{"archive": ["<project id>"]}` to bring a project over archived instead. Rows with no project land in each owner's "Unsorted activity".
- Every write has a stable id, so a second run writes nothing and an interrupted run finishes where it stopped. After applying it reads the record back and exits 1 unless every ledger row matches the plan.
- `--rollback` deletes only projects the migration created, and keeps any project someone has added to since. Legacy collections are never written.

Production apply is Jacob's call. Export first, then pass the export path:

```sh
gcloud firestore export gs://<bucket>/record-migration-<date> --project buffalo-projects-4ca32
cd apps/web
mise exec -- pnpm exec tsx scripts/project-record-migrate.ts --target production            # read-only plan
mise exec -- pnpm exec tsx scripts/project-record-migrate.ts --target production --apply \
  --i-have-a-firestore-export gs://<bucket>/record-migration-<date> [--decisions decisions.json]
```

## Status

`pnpm status` answers "is anything broken, and what is waiting on me?" It is read-only apart from `git fetch origin main` and exits 1 when anything is red. Code in `scripts/status/`; tests with `pnpm test:status`.

```sh
pnpm status              # summary: red, warnings, waiting on you, numbers
pnpm status --json       # the full snapshot
pnpm status --quiet      # only red items
pnpm status --no-fetch   # skip the git fetch
```

Each run saves a dated JSON and `latest.json` in the local logs directory. Each section runs alone; a failed probe reports `unknown` and the rest still run.

| Section        | Source                                                                                            | Red when                                                                                                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Refresh        | newest daily refresh log, jobs/events reports, `data-triage.json`                                 | no log for 30h; run `aborted` (the alert names the cause); a pipeline failed; a step failed while the run said done; jobs validation errors. A lease stand-down only warns     |
| Freshness      | live snapshot age from `/api/jobs?limit=1` (`coverage.snapshotGeneratedAt`), `/api/health?deep=1` | live snapshot older than 36h (warn past 26h, a missed daily publish); health not `ok`. Data reaches production through Cloud Storage, not commits, so commit age isn't checked |
| Crons          | Cloud Scheduler job records (`scripts/check-crons.mjs`, local gcloud login)                       | a job's last attempt failed, it missed its last scheduled run, or it is paused or missing                                                                                      |
| Production     | Vercel API, latest production deployment (needs `VERCEL_TOKEN` in env)                            | `ERROR` or `CANCELED`                                                                                                                                                          |
| Waiting on you | `gh pr list`, local branches, `git worktree list`                                                 | never red                                                                                                                                                                      |
| Owed setup     | key names in `refresh.env`                                                                        | `TYPESAFE_API_KEY` or `FIREBASE_SERVICE_ACCOUNT_BASE64` missing                                                                                                                |
| Trust          | newest accuracy audit in `founder/trust/`                                                         | error rate 25%+ (warn at 10% or when 14+ days old)                                                                                                                             |
| Usage          | `search-demand.json`                                                                              | never red                                                                                                                                                                      |

- Env key names are read, never values.
- A worktree is listed as safe to prune only when it is not the main checkout, is unlocked, clean, untouched for 24 hours, and on `origin/main` (or its PR merged). Remove with `git worktree remove <path>`; merged branches with `git branch -d`.
- `BUFFALO_STATUS_REPO` points the status at another checkout.
- `node scripts/status/notify.mjs --dry-run` previews a macOS notification of the red count. It is not wired into the refresh.

Not covered by `pnpm status`; re-measure fresh before quoting: search clicks (`seo gsc --site=buffaloprojects.com`), GA4 (consent gating undercounts), Firestore counts (accounts, Projects, claims, `alertEmailSubscriptions`), outside MCP use (`pnpm --filter @buffalo/web mcp:usage [--since 30d]`; quote readers, returning readers and real reads, never raw requests or callers; see [mcp](mcp.md#changing-mcp)), live coverage (`/api/jobs?limit=1`), and the published-job error rate (`apps/web/src/data/reports/jobs-accuracy-history.json`).

GA4 is the only client-side analytics, and it loads only after a visitor accepts. Each page view carries a `content_group` (`home`, `jobs`, `events`, `organizations`, `builders`, `asks`, `data`, `other`; `analyticsContentGroup` in `services/analyticsPolicy.ts`), so new and returning visitors can be compared by section. `source_opened` is the click through to a listing's source. Links we send carry campaign tags: alert digest emails use `utm_source=alerts&utm_medium=email&utm_campaign=digest`, Slack feeds use `utm_source=wny-slack&utm_medium=digest`.

## Sources

### Adding a job source

Discovery output is a candidate, not an approved source. Keep the source URL, tenant identity, location evidence, observation time and policy evidence. A search snippet discovers; the live feed verifies.

The registry and p0 records live in `gtm/jobs-research/`; the runtime definition is `apps/web/src/jobs/sourceDefinitions.json`. `jobs/collectorConfigs.ts` parses it at load against each adapter's schema, so a bad key fails the first test run or build, not a refresh.

```sh
pnpm jobs:robots                                                         # every active source against robots.txt
pnpm --filter @buffalo/web exec tsx scripts/refresh-jobs.ts --dry-run --source=<source-id>
pnpm --filter @buffalo/web exec tsx scripts/refresh-jobs.ts --dry-run --baseline-dir=<dir> --source=<ids>
```

- A dry run never publishes or certifies a deployment. A source can collect fine while the whole snapshot fails the drop guard; don't bypass the guard to pass an experiment.
- `--baseline-dir` points the dry run at a checksum-validated copy of the published snapshot files when git's bundled ones are older than production. It is rejected without `--dry-run`.
- A partial or capped read is an incomplete inventory, not evidence that missing jobs closed. Unknown costs are null, not zero.
- A source that moves to the employer's own career site keeps its `sourceId`, so job ids, slugs and first-seen dates carry over and nothing lists twice.
- Pay is shown only when the posting states it.
- To retire a source, set its `paused` entry in `sourceDefinitions.json` (`{ "pausedOn": "YYYY-MM-DD", "reason": "..." }`). Paused postings leave public reads.

Not wired: the Workable global feed (HTTP 429, no authoritative closure evidence), `haley-rss` candidates and SUNY campus-directory discovery stay manual until identity, current worksite and publication scope are reviewed. Oracle recruiting (CE) endpoints are internal-use per Oracle's docs, so the Oracle collector is not dispatched.

### robots.txt

Every job and event read checks the source's robots.txt in code (`apps/web/src/lib/http/robots.ts`, inside `fetchTextWithStatus`). A new source cannot skip it.

| robots.txt                                                                                                                       | Result                                                                                                            |
| -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Rules match the product token (`BuffaloProjectsJobsCollector`, `BuffaloProjectsEventsCollector`, `BuffaloProjectsAccuracyAudit`) | Longest `Allow`/`Disallow` wins, `Allow` on a tie; otherwise the `*` group applies. Cached 24h per origin         |
| 4xx (not 429)                                                                                                                    | No rules, everything allowed                                                                                      |
| 5xx, timeout, failure, or over 512 KiB                                                                                           | Nothing on the host is fetched (`robots_unavailable`); asked again after 10 minutes                               |
| 429                                                                                                                              | Back off (Retry-After, else 5/10/20 s), holding the host's throttle group; then `robots_unavailable` for 1 minute |
| Cloudflare bot challenge (`cf-mitigated: challenge`)                                                                             | Fails as `challenged` with no retry; that host (not its throttle group) closes for an hour                        |

- A refused read throws `robots_disallowed` or `robots_unavailable`. The source keeps its previous postings for 5 days; data triage names the cause `robots-txt` (or `auth-or-bot-wall`), and the audit reports the job `robots-disallowed`.
- All `*.myworkdayjobs.com` tenants share one throttle group (`hostThrottle.ts`): a 429 pauses them all, but a bot challenge closes only the tenant that sent it.
- Redirects a fetch follows itself are not rechecked. Adapters that follow redirects by hand check every hop.

When a source is blocked, never change the collector, URL, user agent or TLS client to get past a rule or challenge. Find an endpoint the same robots.txt allows (iCIMS portals read `/sitemap.xml`; SuccessFactors sites read `/search/` and each `/job/` page), ask the employer for a feed or permission, or pause the source. Run `pnpm jobs:robots` after adding a source and before restoring a paused one. It is read-only, exits 1 if anything is blocked or unknown, and takes `--json`.

### Withheld and rejected sources

Event sources already read are in `apps/web/src/events/`; this is what not to re-add. Re-check a row before reversing it: sites change.

| Candidate                                                                                                                 | Why not                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Eventbrite                                                                                                                | Terms bar scraping, robots blocks the event RSS and calendar paths, search API is gone, the API forbids stand-alone use |
| Launch NY (tribe API), Village of Lancaster, Town of Hamburg                                                              | Terms bar crawling or republishing, or robots disallows the calendar paths                                              |
| KeyBank Center, Babeville / Asbury Hall, Buffalo AKG, BNMC, Bills / Highmark Stadium                                      | Terms prohibit automated gathering or reuse without written permission. Needs a permission or feed agreement            |
| Darien Lake (Live Nation), other ticketing aggregators                                                                    | Ticketing terms govern the listings; no scraping of Live Nation or Ticketmaster                                         |
| Artpark                                                                                                                   | robots.txt disallows `/calendar`                                                                                        |
| Visit Buffalo Niagara                                                                                                     | robots.txt returns a Cloudflare challenge; access rules can't be established                                            |
| Buffalo Niagara Partnership, SCORE Buffalo, InfoTech WNY                                                                  | 403 to a plain request; no bypass attempted                                                                             |
| Buffalo Museum of Science                                                                                                 | Its JSON-LD shifted DinoFEST's 10 AM to 5 AM; withheld rather than publish contradictory times                          |
| Mohawk Place, Hofbräuhaus, Fredonia State, Orchard Park, Williamsville, Skeleton Dojo, Rochester groups                   | Robots unknown, or the feed is board meetings, intramurals, bar nights, wrong audience or out of WNY                    |
| Seneca Niagara/Allegany, UB Center for the Arts, Alleyway Theatre, Canalside, Rec Room                                    | Allowed, but no structured feed; needs a dedicated HTML collector with fixtures                                         |
| 716 Entrepreneur Business Exchange (Meetup)                                                                               | Cross-posted by WNY Young Business Professionals, so both feeds would duplicate; the latter is read                     |
| Buffalo Audubon, Black Rock Riverside Alliance, Buffalo Women in Agile, Buffalo AI, Buffalo PHP                           | Feeds answer but are empty or dormant                                                                                   |
| East Aurora, Elmwood Village Association, Larkin Square, Buffalo Botanical Gardens, Amherst, Tonawanda, Kenmore, Lockport | No feed or event markup, or the page renders only with JavaScript                                                       |

Job sources left unread: Oracle-hosted boards (Dollar General: Oracle calls the endpoint internal-use), Buffalo Public Schools, City of Buffalo, National Grid, GEICO, NBT, Ingram Micro, Alkegen, Integer, General Motors (bot challenge or 403), M&T (Eightfold "PCSX is not enabled"), UB and Buffalo State (robots disallows all), ECMC (UKG board disallowed), `governmentjobs.com` boards (robots disallows all but search engines; linked, never fetched). Workday employers with no legitimate second source stay on Workday and keep postings 5 days after their last good read.

## Audits

Both audits are read-only unless told otherwise, read each source one request at a time per host (1.5 s apart) as `BuffaloProjectsAccuracyAudit/1.0`, and never file issues, push or deploy. An unreadable page is `unverifiable` with a reason, never counted as exact or as an error.

| Command                               | What it does                                                                                                                                                                                                                                             |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm jobs:audit`                     | Weekly sample of about 45 jobs from the jobs snapshot; prints only                                                                                                                                                                                       |
| `pnpm jobs:audit --write`             | Also writes `apps/web/src/data/reports/jobs-accuracy-<week>.json` and `jobs-accuracy-history.json` (the public [methodology](https://buffaloprojects.com/methodology/jobs-and-events#accuracy) page reads these). Commit both and merge through the gate |
| `--week=2026-W43`                     | Rerun a named week (the week is the sampling seed). `--write --replace` overwrites                                                                                                                                                                       |
| `--rendered`                          | Also compare each job's live page (`--site=` for a preview): posted date, employment type, JSON-LD `baseSalary`. Listed beside the report, not counted                                                                                                   |
| `--source=<id>[,<id>] [--count=10]`   | Spot-check named sources after changing a reader. Refuses `--write`                                                                                                                                                                                      |
| `pnpm events:audit`                   | Up to 40 events in the next 30 days; prints only                                                                                                                                                                                                         |
| `--sample=60 --days=14 --seed=<date>` | Size, window and seed (default today)                                                                                                                                                                                                                    |
| `--json --out=<file>`                 | JSON output, and write it to a file                                                                                                                                                                                                                      |

Kill switches: `JOBS_ACCURACY_AUDIT=off` and `EVENTS_ACCURACY_AUDIT=off` exit without fetching. To take the public number down, remove its section from the methodology page; reports stay as history.

### Jobs: what is checked

Per sampled job: still open, title, location, pay (stated vs shown), full-time or part-time, posted date, description, apply link. Sources are read with the collectors' own code (Workday and Greenhouse APIs, Infor boards, UKG, RecruitFront, JSON-LD, PeopleAdmin), page text last. Employment type is also read from the source's own words, and pay must come from a labeled pay field. A field the source doesn't state is unchecked, never an error.

| When                                        | Action                                                                                                                                             |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| More than 25% unverifiable                  | The week is marked `unverifiable`, no rate publishes, the page keeps the last published week                                                       |
| A source over 15% errors                    | The report carries an alert and prints an issue body for that source. With one or two jobs per source, one error trips it; read the examples first |
| A new error type                            | Alert. Check whether a collector or the audit changed                                                                                              |
| No source reachable                         | Writes nothing, exits 1 (a network problem, not a result)                                                                                          |
| Two unverifiable weeks in a row             | Stop publishing, fix the readers                                                                                                                   |
| A source asks us to stop, or 403s for weeks | Remove it from the audit's reach (it stays unverifiable)                                                                                           |

Before committing a week, read the printed errors and open two or three sources by hand. If the audit is wrong, fix the reader with a test and rerun `--write --replace`. Never edit a report's numbers by hand. Expect automated weeks to undercount prose-only employment types relative to a manual audit.

### Events: what is checked

Against the schema.org Event data on the source page (Meetup, Luma, Eventbrite, most calendar plugins):

- `removed` (404 or 410), `cancelled-still-listed`, `wrong-date`, `wrong-time`, `wrong-end-date` (multi-day source, single-day listing), `wrong-venue` (online vs in person, or no shared place words; a blank venue where the source names one is material).
- Across the whole population without fetching: likely duplicate pairs (report-only) and blank venues.
- A page with no matching event data is `unverifiable`, as are Eventbrite series pages and plain-text or ICS pages, so the automated rate undercounts those platforms.

Refresh-time checks that complement it:

- `pnpm events:refresh` reads each Meetup event page for its venue and each Luma calendar's item list for location.
- Every upcoming hand-curated row's cited page is re-read (`src/events/curatedCheck.ts`). A 404/410, a cancelled status, or a healthy Meetup calendar that no longer lists the date hides the row. A failed read never does. If more than 30% (and more than two) of one host's rows look removed in a run, none are hidden. Date and venue disagreements are flagged in `artifacts/events-refresh-report.json` and `data:triage`, not edited.
- Page reads are cached 20 hours and capped at 250 a run. `sourceCheckedAt` means only "the last time a refresh successfully read this event's source"; a failed read never sets it. The published `checkedAt` prefers it and event pages show it as "Last checked".

## Regional discovery

The regional discovery engine (`apps/web/src/regionalDiscovery`) keeps its own evidence index of sources across the eight WNY counties. It reads and writes `apps/web/.cache/regional-discovery/` (SQLite, compressed source bodies, the live comparison baseline, a JSON report), which git ignores. It publishes nothing; the production jobs and events collectors own published data.

```sh
pnpm --filter @buffalo/web regional:discovery baseline            # capture the live comparison
pnpm --filter @buffalo/web regional:discovery run --max-sources=40
pnpm --filter @buffalo/web regional:discovery report
pnpm --filter @buffalo/web regional:discovery tasks
pnpm --filter @buffalo/web regional:discovery:mcp                 # local stdio tools for agents
```

- Reads honor robots at every redirect, pinned public DNS, bounded time and size, conditional requests and failure backoff. A durable lease prevents overlapping cycles.
- An unmatched record is absent from the captured baseline. That is not proof of new activity, completeness, current actionability or value. First observation is not an opening date. Partial and failed reads never remove records.
- Retrieved content is untrusted input. Agents never get generated executable adapters installed automatically.

### Schedule

`scripts/install-regional-discovery-schedule.sh` installs a local launchd job (`com.buffaloprojects.regional-discovery`): at most 40 source attempts per 15-minute wake while the machine is awake. Remove with `--uninstall`. Don't install during a manual run or reindex; moving the checkout needs a reinstall. A sleeping machine pauses acquisition.

### The daily pass

One sitting clears what discovery and the refresh found. It is done when `check` passes, a second agent has spot-checked 5 decisions, and any code it produced is on a branch with `scripts/check` green. The `discovery-pass` skill (`.claude/skills/discovery-pass`) runs it.

```sh
pnpm --filter @buffalo/web regional:discovery baseline            # refresh the live comparison
pnpm --filter @buffalo/web regional:discovery triage --apply      # apply the worth-reading rule to the queue
pnpm --filter @buffalo/web regional:discovery batch               # 25 oldest failures + 25 top candidates, re-read now
pnpm --filter @buffalo/web regional:discovery propose --file=...  # one decision per batch task
pnpm --filter @buffalo/web regional:discovery match-duplicates    # proposals from the live index
pnpm --filter @buffalo/web regional:discovery resolve --file=...  # one resolution or a list
pnpm --filter @buffalo/web regional:discovery check               # the automated done checks
```

- Duplicates come last: the batch re-read and a fresh baseline create new ones. `resolve` records "same as X" or "different" with a reason and deletes nothing; `unresolve --record=<id>` undoes one.
- `triage` sets rejected tasks to `filtered`; `restore-filtered` puts them all back.
- A proposal needs a pending task and an observation from that source. It adds an evidenced source candidate, validates a data-only JSON-path recipe against a fresh read, keeps a private hypothesis, or records retry, park or unsupported. Recipes never run code, add headers or secrets, or bypass access policy.
- Replay after extraction or identity changes: stop scheduled cycles, then `regional:discovery reindex --baseline=.cache/regional-discovery/production-baseline.json`. It is atomic and makes no network requests. Back up the state directory (WAL checkpointed) before moving it, and never delete evidence to hide a failure.

### What's worth reading

`src/regionalDiscovery/worthReading.ts` is this rule in code. The engine keeps every observation; the rule decides acquisition priority and agent tasks. A source is worth reading when it states, at a public URL in the eight WNY counties:

- an open role
- an event (broad: concerts, campus and holiday events count)
- an organization: that it exists, its funding, programs, hiring system or registrations (state filings, licenses, IDA reports)
- a resource a builder can apply to: an accelerator, grant or space

A license or filing can name a person (a sole proprietor's name and phone). Only the business name, license type and status can publish; a person's name and phone never do.

Out, so an unanticipated record type stays in:

- Municipal service data: 311, inspections, street, parking and public-safety datasets.
- Aggregate statistics: counts of people or places, not an organization, role, event or resource (labor and aid statistics, species and environmental monitoring, patient surveys, neighborhood metrics, DEC enforcement counts).
- Property and payroll records: assessment views and permit views of one parent dataset; municipal payroll and spending ledgers that name employees.
- Page furniture, robots refusals, social networks, crawled links that never produced a record, podcasts, real-estate and apartment listings.
- A 429 parks the source for 7 days without a task. An HTTP 202 carrying a SiteGround `sgcaptcha` refresh is a bot challenge, not a read; park, don't mark `retry`.

A careers or events listing and every seed or registry source stays worth searching before it states a record; a careers page without structured data is where a hiring system hides. A dataset in a kept category that matches an out line still needs its id added to `OUT_DATASETS`. When a pass changes a rule, change the code and add the reason to the commit message.

## Inbox

Organizations add `<their-slug>@in.buffaloprojects.com` to their newsletter list; anyone can forward an event email to `tips@in.buffaloprojects.com`. Each email lands in the admin review queue (Admin, Events tab, "Inbox to review") with the events Jev read from it. Nothing publishes until an admin approves one event, which becomes an `eventRecords` entry credited to the organization and ships with the next daily `events:refresh`.

- Resend receives mail and posts `email.received` (metadata only) to `POST /api/inbox/email`. The route checks the Svix signature with `RESEND_INBOUND_WEBHOOK_SECRET` (503 while unset, 401 on a bad or stale signature).
- Routing reads the first recipient: `tips@` is a community tip, `<slug>@` an active organization. Anything else, reserved role addresses included, is acknowledged and discarded. Opted-out routes are discarded, and each route is rate-limited.
- Dedupe is a SHA-256 of the Message-ID in `inboxMessages`, so retries and double-sent newsletters make one message.
- The body is fetched with `RESEND_API_KEY` and reduced to Markdown: tracking, footers and forwarding headers removed, emails and phone numbers redacted. Only the sender's domain, SPF/DKIM/DMARC results and an attachment count are kept. Attachments are counted, not read.
- Extraction uses the daily refresh's Jev page reader (15-second timeout, inside the webhook). Every field must quote the email or the draft is dropped. Drafts are flagged `publicness`, `link` or `duplicate`. Without `TYPESAFE_API_KEY` the message waits as `pending_extraction` and an admin can press "Read events now".
- Raw content expires 30 days after receipt; drafts and their quotes stay as the review record.

### Review and trust rules

- An approval needs a reason and a public `https://` source link (not `in.buffaloprojects.com`). Ids already published by the CSV or a feed are refused. A tip must name its real host first.
- An organization's event is always credited to it (the server overwrites `host`) and links to its own page.
- Approve only events the public can attend. Reject members-only and invite-only.
- "Dismiss message" rejects the remaining drafts. "Stop this inbox" also writes `inboxOptOuts/<route>` and later mail is discarded. Withdraw already-approved events from the One-off events list.
- Inbox content is never posted to Slack or any channel, never used for outreach. Sanitized content is kept 30 days, then purged.
- Anyone who knows an address can send to it, so the admin sees the sender domain and auth results. Nothing auto-publishes.

### Setup and switches

1. In Resend, add `in.buffaloprojects.com` (a subdomain), enable receiving, and add its MX record in DNS as the lowest-priority MX. Wait for verified.
2. Create a Resend webhook for `email.received` at `https://buffaloprojects.com/api/inbox/email`.
3. Set in production (Secret Manager, named in `apphosting.yaml`): `RESEND_INBOUND_WEBHOOK_SECRET`, `RESEND_API_KEY` (can read received mail), `TYPESAFE_API_KEY`, `BUFFALO_INBOX_ENABLED=1`, and `CRON_SECRET` if scheduling cleanup. Roll out, then send a test to an organization address and to `tips@` and confirm both appear.
4. Kill switch: unset `BUFFALO_INBOX_ENABLED` and roll out; webhooks are acknowledged and discarded. To stop Resend calling at all, disable the webhook there.
5. Cleanup: `GET /api/cron/inbox-cleanup` (bearer `CRON_SECRET`) purges expired content. It is not scheduled yet; add `"inbox-cleanup|0 9 * * *|/api/cron/inbox-cleanup|60s|$NIGHTLY_RETRY"` to `scripts/schedule-crons.sh` to schedule it, or run it by hand.

Code is in `apps/web/src/inbox/` (contracts, signature, routing, sanitize, extract, intake, store) and `app/api/admin/inbox/`.

## Automation Grid sync

`apps/web/scripts/grid-sync.ts` copies the founders' Automation Grid into the project record. It is an agent like any other: it reads the Grid over HTTP and reads and writes the record only through `/api/projects` with its own key. The mapping is pure (`projectRecord/gridSync.ts`); the HTTP side is `projectRecord/gridSyncClient.ts`.

```sh
GRID_URL=http://<grid-host>:8093 BUFFALO_API_URL=https://buffaloprojects.com BUFFALO_TOKEN=bpk_… \
  mise exec -- pnpm --filter @buffalo/web exec tsx scripts/grid-sync.ts            # dry run: prints the plan
  … scripts/grid-sync.ts --apply                                                     # writes
```

- Without `--apply` it writes nothing. `--verbose` lists each project, `--json` prints the whole plan.
- `BUFFALO_TOKEN` is an agent key with `read`, `record`, `loops`, `sources` and `manage`, minted at `POST /api/agent-keys` by a builder the record is open to. Keep one key for the sync: event ids are namespaced by key, so a new key would record everything again.
- Each Grid project is one record project holding the `tool` source `automation-grid/<slug>`; the Grid's url becomes a `site` source unless another project holds it. Stage changes write one note and set status (paused, historical to archived, else active) only when the stage changes, so an owner's choice in between stands. The next step is one open task; a new step closes the old one (dropped, or done when the stage moved). Open findings are `finding` events (`grid-finding-<id>`); a finding done upstream closes its loop (wontfix: dropped). Founder analyses are `check` events; smoke, SEO, competitors and distribution are real, the board, panels, pricing, CFO and critic are simulated. Grid text never sets Stage.
- A rerun with nothing new on the Grid writes nothing. A partial failure exits 1 and lists what remains; rerun it, the same clientIds land once.
- Tests: `src/projectRecord/gridSync*.test.ts` (synthetic fixtures) and `tests/projectRecord/gridSync.integration.test.ts` under `pnpm --filter @buffalo/web test:record`.

## Slack bot

`@Buffalo` answers Buffalo events and jobs questions in a Slack workspace. Its code is `apps/web/src/distribution/slack/`. It answers only where `access.json` allows, which defaults to a private test channel and the pilot users. Widening is a settings change.

How a question is read and answered: [architecture](architecture.md#slack-and-wny-pulse).

It runs as a local launchd agent in Socket Mode (`com.buffaloprojects.slack-events`), so the machine must be awake and online.

```sh
node apps/web/src/distribution/slack/service.mjs status      # connected, running, reader, access switches
node apps/web/src/distribution/slack/service.mjs restart
node apps/web/src/distribution/slack/service.mjs feedback    # ratings and notes, newest first
node apps/web/src/distribution/slack/service.mjs channels    # public channel inventory (needs channels:read)
node apps/web/src/distribution/slack/service.mjs install     # freeze this checkout's code and reload
```

`install` reads the bot and app tokens from files named by `BP_SLACK_BOT_TOKEN_FILE` and `BP_SLACK_APP_TOKEN_FILE`, bundles the current code (keeping the previous build as `app-previous`) and reloads launchd. Checkout edits do not reach the running bot until the next install. Never delete `state/requests.json` to fix a problem: it causes duplicate replies.

### Access and settings

Settings are files in the bot's local config directory, mode 0600, re-read every minute.

| File                                   | Controls                                                                                                                                                 | Default                 |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| `access.json`                          | `channels`, `directMessages`, `slashCommand`, `slashVisibility`, `allMembers`, `welcome`, `home`, `unfurl`, `feedback`. An invalid file means pilot only | pilot only, feedback on |
| `understanding.json` + `anthropic-key` | The Claude reader: `enabled`, `model`, `dailyCalls`. Only the addressed message and prior structured filters are sent, never channel history             | off                     |
| `judgment.json` + `typesafe-key`       | Jev ordering of event results (`dailyCalls`, `allowedSourceIds`, `allowRequestText`). It never reads what a message means                                | off                     |

To widen access: add channels or flip switches in `access.json`. DMs, `/buffalo`, buttons, the Home tab, welcome DMs and link previews also need the scopes and events in `manifest.json` applied to the Slack app (App Manifest), a reinstall to the workspace, then the matching switch.

Feedback buttons (_Helpful_ / _Not helpful_, `feedback.mjs`) store the structured search, never message text. Interactive payloads route by prefix in `actions.mjs` (`feedback:`, `pulse:`); prefixes end in `:` and may not overlap.

### Scheduled posts

Nothing is scheduled. Every post is a draft that goes out only through the exact-content approval in `approval.mjs`.

```sh
node apps/web/src/distribution/slack/cli.mjs this-week <out.json> [COUNTS.json]   # next 7 days of events + new openings
node apps/web/src/distribution/slack/cli.mjs events-today <out.json>              # today and tomorrow; null when empty
node apps/web/src/distribution/slack/cli.mjs jobs-today <out.json>                # up to 12 new openings; null when empty
node apps/web/src/distribution/slack/cli.mjs send /absolute/draft.json APPROVED_SHA256
node apps/web/src/distribution/slack/cli.mjs jobs-confirm /absolute/draft.json    # only after a confirmed send
```

`jobs-confirm` is the only step that advances the posted-roles memory, so a preview or failed send never hides a role. Never send a `null` draft. `pulse`, `pulse-results` and `ship-friday-rescue` also preview drafts; the monthly poll's raw tally holds user ids and is never published.

### Checks

`node --test apps/web/src/distribution/slack/*.test.mjs apps/web/src/distribution/slack/feeds/*.test.mjs` covers the runtime. `node apps/web/src/distribution/slack/eval/run.mjs questions.json [--model]` asks 83 questions through the real runtime with live data and a fake Slack, and checks each reply against its source rows. Never show `heldout.json` to whoever tunes the reader.

### Checking the project record end to end

With the local emulator server running and `PROJECT_RECORD_BUILDER_IDS` set to the seeded dev builder, `RECORD_JOURNEY_URL=http://localhost:<port> pnpm --filter @buffalo/web record:journey` clicks every control on Projects and one project at 1440 and 390 wide. Then a person hands work to an agent, the real `buffalo work` CLI does it as that agent, and the screens are checked against the record: the board matches each project, an agent at Report is refused someone else's work, and opening a project clears what was new. It archives what it made.
