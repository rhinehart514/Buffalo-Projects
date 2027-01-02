# Operations

How Buffalo Projects is released, refreshed, watched and kept true. Safeguards (merging deploys, Secret Manager holds the env values, `src/data/*.json` is not live, shared checkout) are in [AGENTS.md](../AGENTS.md#safeguards). Domain ownership and data flow are in [architecture](architecture.md). Run every `pnpm` command through `mise exec --` so it uses the pinned Node.

## Release

CI (`.github/workflows/ci.yml`) runs the release gate on every PR, sized to the change by `scripts/ci-tier.mjs`. The one required check is `gate`, so auto-merge waits for whatever the tier ran.

`mise exec -- pnpm ship -m "type(scope): what" -m "why, and what you tested" -- <paths>` is the whole path (`scripts/ship.mjs`). The first `-m` is the title, 72 characters at most; the second is what a reviewer reads. It stops if another open pull request, or a commit on `main` newer than the checkout, changes the same code (docs count only when nothing else changed), because about fifteen pull requests repeated finished work; `--anyway` ships regardless. A machine without `mise` can run `pnpm ship` on any release of the pinned Node major. Nobody runs `firebase deploy` or watches a rollout by hand; merged is shipped once a `deploy.yml` run is green for that commit or a later one, about ten minutes after the merge. `gh workflow run deploy.yml` starts one by hand.

### Gate

The steps live in `lefthook.yml` (pre-commit), `scripts/pre-push.mjs`, `scripts/check.mjs` and `scripts/check-plan.mjs` (`pnpm check`), `.github/workflows/ci.yml` and the nightly `.github/workflows/hygiene.yml`. Dead code and unused dependencies never hold a release. `pnpm check` is CI's fast and lint jobs: lints, typecheck and script tests, no unit tests; the typecheck goes first, the rest run together (`scripts/run-steps.mjs`) and every failure is listed at the end. Unit tests run in CI's related or sharded jobs, and locally in `pnpm verify:quick`.

- The dependency audit is not part of the PR gate, so a new upstream advisory can't block unrelated work; run `pnpm audit --prod` when touching dependencies.
- Locally, `pnpm verify` needs network (audit), Java 21 (Firestore emulator) and Playwright Chromium. A step missing its infrastructure prints `SKIP`; a skip is a check not run.
- The tests that need Firebase emulators run with one command, `pnpm --filter @buffalo/web test:emulator`: the project record's store, account deletion and the `@emulator` browser specs. It starts its own emulators, builds the site and serves it, then stops them, so stop `pnpm emulators` first; the agent onboarding spec also reads GitHub. `test:rules`, `test:record` and `test:e2e:emulator` run one suite each; CI runs only `test:rules`.
- The gate's production build and E2E server never call Grants.gov or USAspending (`apps/web/scripts/gate-offline.mjs`), so a slow federal API can't hold a release. Production still reads both.
- `LEFTHOOK=0` skips the hooks (staged-file lint, the pre-push typecheck) in an emergency. CI still gates the merge.
- Review owner/public data boundaries, source attribution and rollback before merging. A new external source needs an approved acquisition path and redistribution terms.
- Never record test counts from another commit as evidence. Existing failures are recorded with provenance, not hidden by editing a baseline.

### Deploy

Production is Firebase App Hosting (`apphosting.yaml`, `.firebaserc`). DNS is on Cloudflare.

- Every value lives in Secret Manager under its env name; `apphosting.yaml` only names it. To change one: `gcloud secrets versions add NAME --data-file=-`, then roll out. A new secret also needs `firebase apphosting:secrets:grantaccess NAME --backend web`.
- The backend is connected to GitHub (Developer Connect connection `apphosting-github-2`, repository link `rhinehart514-buffalo-projects`) with automatic rollouts off (2026-12-11). One rollout per merge was 25-30 builds on a busy day, each a cold server and an emptied CDN, and most of the Google bill, so `deploy.yml` starts them instead; it spaced them an hour apart until 12/18, when Jacob dropped the spacing so a merge reaches production as soon as it can. If the bill climbs again, that is the lever. A manual rollout of a commit is `firebase apphosting:rollouts:create web --git-commit <sha>`. The daily refresh still uploads source with `firebase deploy --only apphosting:web` after it publishes a snapshot, because jobs are baked into the build; it writes the commit to `.build-sha` first, so `/api/health` reports it.
- `deploy.yml` runs on every push to `main`, hourly as a backstop (GitHub skips scheduled runs when busy; it once ran 3 in 4 days), and by hand (`scripts/verify-live.mjs`). Runs share one concurrency group: one runs, at most one waits, and a newer merge replaces the waiting run, which shows as cancelled. A run ships whatever `main`'s head is when it starts, so merges that land during a rollout go out together in the next one and none is stranded. It signs in keylessly through the `github` workload identity pool, which trusts only this repository's `main`, as `github-deploy@` (`roles/firebaseapphosting.developer`). Its runs are GitHub's record of what reached production.
- pnpm overrides live in `pnpm-workspace.yaml`, and the root `package.json` keeps an empty `dependencies`: App Hosting rewrites `package.json` before installing, which drops the `pnpm` field and turns a missing `dependencies` into null.
- The App Hosting build runs no tests; the PR's CI already did. A small-tier PR skips the production build in CI, so a build break would first show as a failed App Hosting build: the previous rollout stays live and that `deploy.yml` run goes red.
- Crons are Cloud Scheduler jobs, defined in `scripts/schedule-crons.sh`. Every cron route is safe to call twice. The [cron alarm](#cron-alarm) catches what retries don't.
- Google costs stay near the free tier on purpose. The server is billed per second it is awake, so public reads are answered by App Hosting's CDN (see [CDN](#cdn)) and share images are cached like their pages. App Hosting's image repository (`firebaseapphosting-images`) keeps the five newest builds and deletes anything older than six hours, so rolling back further means rebuilding from the commit. Budget alerts on the billing account email at $1 and at $10 for this project; nothing caps spend automatically.
- Rate limits read the client from `x-fah-client-ip` on App Hosting (`proxyAddress.ts`). Each class in `rateLimit.ts` says where it counts: Firestore for anything that sends email, costs money or must hold across servers, this server's memory for the rest.

### Firestore

- **Reading and writing it.** `.firebaserc` defaults to the emulator project, so a Firebase command without `--project production` reads `demo-buffalo`, not production. The CLI is a dev dependency: `mise exec -- pnpm --filter @buffalo/web exec firebase <command> --project production`. For agents, run the same package's MCP server (`firebase mcp --dir <folder> --tools <list>`) from a folder whose own `.firebaserc` defaults to production, and list the tools by name: the full set can delete a database or its backups. It uses the owner's login, so a write is live at once and skips the app's checks. Read the document first, and ask before changing or deleting one.
- **Expiry.** `requestLimits` and `recordSignals` delete themselves by a TTL policy on `expiresAt`, recorded in `firestore.indexes.json`. `recordOrders` (gated off) has its policy written there too, and it must be deployed before order pages open. A new collection that writes an expiry needs its own policy, and the field must be a Timestamp: a string never expires. `requestLimits` had none until 12/22/2026 and had kept 218,000 expired rows.
- **Backups.** Daily, kept 7 days, with delete protection on (12/22/2026). List them with `gcloud firestore backups list`; a restore (`gcloud firestore databases restore`) always goes into a new database.
- `firestore.indexes.json` and `firestore.rules` don't deploy on merge: `firebase deploy --only firestore --project production`, after asking.

### CDN

DNS for `buffaloprojects.com` points straight at App Hosting, with nothing in front of it. App Hosting's built-in CDN answers what the origin marks shareable: a public GET with `s-maxage` (or `public` and `immutable`) is served from the CDN until it expires, so the server stays asleep for repeat reads. `/_next/static` files are immutable and kept for their full life. A response that is `private`, `no-store` or sets a cookie is never cached, so a page that must not be shared says so in its own `Cache-Control`. Next sends a page's shortest revalidate as its `s-maxage`, so a data read that expires sooner than the page shortens it everywhere it's read: the shell's events pointer (`events/syncLiveEvents.ts`) and the Organization directory and what Organizations say about jobs (`lib/publicReadCache.ts`) keep a day, because every daily job page reads them. Next sends share images and the sitemap as `max-age=0` whatever their `revalidate`, so each says its own: a share image opts in with `shareImageCache` (`lib/shareCard.tsx`) for as long as its page, never by an address rule, and the sitemap's hour is in `next.config.mjs`. An Organization's edit shows at once on the instance that saved it and everywhere within a day. There is no saved copy behind the CDN: when the origin fails (billing, a bad rollout, a regional outage), only what the CDN still holds keeps answering.

### Deploy alarm

`apps/web/src/ops/deployLag.ts`, run by the 15:00 UTC data-freshness cron, emails once main has commits production hasn't served for 3 hours. A build with no `BUILD_SHA` reports unchecked and never alerts. The refresh also fails with an email if production doesn't serve what it published (snapshots and deployed commit) within 30 minutes.

### Cron alarm

`.github/workflows/crons.yml` runs `scripts/check-crons.mjs`, which says what fails it.

- Run it by hand: `node scripts/check-crons.mjs` (local gcloud login). Rerun a failed job: `gcloud scheduler jobs run <name> --location=us-central1 --project=buffalo-projects-4ca32`.
- The workflow signs in like `deploy.yml`, as `github-deploy@`, which needs `cloudscheduler.jobs.list` and nothing more. The one-time grant is a custom role, `cronAlarmReader`, holding `cloudscheduler.jobs.list` and `cloudscheduler.jobs.get` (not `roles/cloudscheduler.viewer`, whose full view includes the job's bearer header). Without the grant the workflow fails with a 403 that names it.

### Mail alarm

`hi@buffaloprojects.com` is the public contact and security address. Cloudflare Email Routing (the zone's DNS is on Cloudflare) forwards it, and every other apex address, to the owner's inbox. The site's own mail sends from `mail.buffaloprojects.com` through Resend and doesn't depend on it.

`.github/workflows/mail.yml` runs `scripts/check-mail.mjs` daily. Each red line names the fix. Run it by hand with `node scripts/check-mail.mjs`; it needs no credentials.

### Verify after deploy

Merged is not shipped until a `deploy.yml` run is green for that commit or a later one (`scripts/verify-live.mjs`). `pnpm verify:live` runs the same smoke by hand. Check by hand only the route, API or MCP output the change itself touched.

Record the SHA you verified and whether it was preview or production. A release report says what changed, what passed, what failed, what is unavailable, and which public behavior was checked.

### Rollback

- Revert only the reviewed change, or roll out a known-good commit (`firebase apphosting:rollouts:create web --git-commit <sha>`). `deploy.yml` leaves a rollback alone: it never rolls out a commit App Hosting already built, so the next merge is what moves production again. Record the last verified release and source snapshot separately.
- Never delete owner data or overwrite a newer source observation to hide a failure. A stale snapshot served during recovery keeps its real timestamp and stale status.
- Never copy credentials into issues or prompts, or widen scopes to repair access.

### Gotchas

- Local green is not production green. `verify:quick` never runs `next build`, so prerender errors and runtime-only crashes (jsdom loaded in a read path returned 500 from `/api/jobs`) show up only after deploy.
- To reproduce a build problem with live data, source the refresh env file, set `SNAPSHOT_SOURCE=storage` and build in a clean `git archive` copy. Snapshots are read from disk, never imported (a static import ran the build out of memory).
- A local `next build` rewrites `apps/web/src/data/job-redirects.json`; `pnpm ship` leaves it out, so never stage it by hand.
- The pre-push hook scans the working tree, untracked files included, so another session's work can block your push. Verify in a clean `git archive` copy, then push with `LEFTHOOK=0`.

### Send switches

Each is off unless set to `1` in production: a Secret Manager value, an `env` entry naming it in `apphosting.yaml` (only `PROJECT_SCOUT_OPEN` has one today), then a rollout. Each needs mail configured (`RESEND_API_KEY`, or SMTP). Turning one on emails people outside the team, so it is the maintainer's call.

| Env name                       | What it sends                                                                                                                                                            | Default |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| `EMPLOYER_REPLY_EMAILS`        | The first ask about a listed role emails the Organization's reply link to whoever holds its page. Off, the link still shows in the admin tab "Employer replies"          | off     |
| `EMPLOYER_MONTHLY_EMAILS`      | Asks each employer who keeps a page what is still open, once a month at most (`/api/cron/employer-questions`, daily). Off, nobody is asked and no posted job comes down  | off     |
| `ORGANIZATION_CLAIM_EMAILS`    | The claimant is emailed when a claim is approved or rejected. Off, they see it on the page and their Team                                                                | off     |
| `RECORD_NOTICES`               | The hourly notices email to account holders (`/api/cron/record-notices`)                                                                                                 | off     |
| `BUFFALO_INBOX_ENABLED`        | Not a send: turns the [Inbox](#inbox) on                                                                                                                                 | off     |
| `SEARCH_GAPS_OPEN`             | Not a send: publishes topics searched for and not found, at `/api/search-gaps` and as `list_search_gaps` on `/mcp` ([searches that miss](#searches-that-miss))           | off     |
| `BUFFALO_FINDS_ENABLED`        | Not a send: gives every agent `share_find`, which queues [shared pages](#shared-pages) for review                                                                        | off     |
| `BUFFALO_AGENT_ALERTS_ENABLED` | Not a send: lets a signed-in agent ask what is new for its person ([agent alerts](#agent-alerts))                                                                        | off     |
| `PROJECT_SCOUT_OPEN`           | Not an email: shows people what fits a project, and lets their agents be called when something new does ([agent alerts](#agent-alerts)). `1`, or account ids with commas | off     |
| `FIRST_SALE_OPEN`              | Not an email: opens `/sell`, the dated plan to a first sale, to anyone with no account                                                                                   | off     |

### Agent alerts

With `BUFFALO_AGENT_ALERTS_ENABLED=1`, a signed-in agent can ask what is new for its person since it last asked: jobs and events for their saved searches, changes to what they saved, and funding programs that now take applications. What it asks and gets is in [MCP](mcp.md#what-is-new-for-a-person).

- Asking stores nothing: the agent keeps a cursor and asks again with it. An agent that wants to be called instead, as ChatGPT does, gives an address, which is kept (`recordEventCalls`) with a sealed secret and dropped after 7 days unless its app asks again. A person stops it in their agent app, by removing the saved search, or by removing the agent's key on the Agents page.
- It turns two things on together: a `cursor` on `buffalo.week` for any agent, and MCP version 2026-07-28 with its Events extension at `/mcp` and `/api/agent/mcp` for calls with a key. A signed-in client that speaks that version, Claude Code among them, then uses it for every call, not only for events.
- Off, `buffalo.week` lists no cursor, `GET /api/week?cursor=` answers 404 and says it isn't open, and a 2026-07-28 client is told the version isn't supported.

`PROJECT_SCOUT_OPEN` opens the same events for a project alone, for the people it names, with the `buffalo.scout` tool and "What fits" on their project page. Calls need `SOURCE_KEYS_ENCRYPTION_KEY` or `OAUTH_ENCRYPTION_KEY` to seal secrets and go out with the hourly `/api/cron/record-notices`, whose answer counts them under `calls`.

When opening either: check production `server/discover`, `events/list` and `tools/list` with a key, then add this server to Claude Code at `/api/agent/mcp` and wait for one real alert. To turn it off, unset it and roll out; clients go back to the older version.

## Refresh

`scripts/refresh-data.sh` is the daily jobs and events refresh. It runs on a maintainer's Mac; a [server runner](#server-refresh) is written and not turned on.

1. Collect jobs and events, then validate the snapshots, including a unit-test pass (`scripts/check-live-data-tests.mjs` lists the few tests that read new data). Any validation or test failure stops the publish, and the alert email carries the output; a source that fails to collect only holds back itself (below).
2. Publish. A new monthly jobs edition or weekly accuracy check is always committed as code. In storage mode the `src/data/*.json` files in git are stale.
3. Wait until production serves what was published: the new jobs snapshot (`/api/jobs` coverage) if jobs refreshed, the new events snapshot (`/events` `dateModified`) if events did, and the deployed commit (`/api/health`) after a storage-mode deploy.
4. Notify search engines (below).
5. Send saved-search digests to Builders and confirmed email-only subscribers (`alertEmailSubscriptions`), only once production serves the new snapshot. Each send carries an idempotency key per recipient and digest window, so a rerun within 24 hours never mails the same digest twice. `UNSUBSCRIBE_SECRET` must match production's.

A source that fails keeps its previous postings for 5 days (`MAX_RETAINED_SOURCE_AGE_DAYS`), then they are removed as `evidence-too-old`.

### Runner and guards

The refresh runs on a maintainer's Mac: `scripts/refresh-data-local.sh`, 7:17 AM from a local launchd job. Install with `scripts/install-refresh-schedule.sh` (rerun after changing the wrapper, never mid-refresh). It works in its own checkout, reads secrets from a local `refresh.env`, and runs `scripts/refresh-data.sh --runner=mac`. A failure raises a macOS notification.

Build `refresh.env` from Secret Manager (`gcloud secrets versions access latest --secret=NAME`); the wrapper warns at startup and the mailer refuses placeholders.

Guards live in `apps/web/src/ops/refreshRunner.ts`:

- A Firestore lease (`systemState/refreshLease`, 3 hours) blocks overlapping runs, and a run that no longer holds it publishes nothing. A success in the last 6 hours blocks a second push. `--force` skips the second check, never an active lease.

### Run by hand

```sh
launchctl kickstart gui/$(id -u)/com.buffaloprojects.refresh   # the installed job
scripts/refresh-data-local.sh --no-push                        # refresh without publishing
scripts/refresh-data-local.sh --no-push --force                # even if today's already succeeded
pnpm jobs:refresh                                              # jobs only
pnpm --filter @buffalo/web events:refresh                       # events only (EVENTS_SOURCE_PAGES=off skips page reads)
pnpm --filter @buffalo/web data:triage                          # what needs attention
```

`--accept-growth` and `--accept-drop` on the local wrapper override the snapshot size guards. Do not use them to make a failing run pass.

### Server refresh

A Cloud Run job, `daily-refresh`, runs the same `scripts/refresh-data.sh` with `--runner=cloud` (`scripts/refresh-cloud.sh`, image `deploy/refresh/Dockerfile`). Nothing below exists until someone runs these commands.

`REFRESH_MODE` is the switch. `live` publishes; anything else is shadow mode, which collects and validates, publishes nothing, takes no lease, and emails `ADMIN_EMAILS` a list of the sources it read differently from the published snapshot (also saved as `shadow/<run id>.json` in the state bucket). Jobs are compared source by source; events only by each feed's count, so a feed neither runner can read also shows. Run it in shadow until the differences are ones you accept: whether employers' sites answer a Google address as they answer a home one is not known until then.

The job runs at 3:00 AM Buffalo time. Live, it has published before the Mac's 7:17 run, which then stands down (a success in the last 6 hours); if the server failed, the Mac publishes. Its task timeout (150 minutes) is under the lease (3 hours), and a lease it leaves behind has expired before 7:17.

What differs on the server: the monthly jobs edition is committed only with `REFRESH_GITHUB_TOKEN` (without it the Mac does it); saved-search digests only with `REFRESH_DIGESTS=1`; the data-triage GitHub issue is not filed. A run killed by the platform sends no email: the next run reports it as abandoned, and the data-freshness check reports stale data.

The size follows the jobs refresh's memory limit (`--max-old-space-size` in `apps/web/package.json`, 10 GB since 12/29) plus room for the files a run writes, which Cloud Run counts as memory; more than 8 GiB needs 4 vCPU. `scripts/refresh-cloud.test.mjs` fails if the job below is too small for that limit. When shadow runs show a lower peak, lower both.

Cost, from a 55-minute run a day on 4 vCPU and 16 GiB at [Cloud Run's list prices](https://cloud.google.com/run/pricing) (checked 12/30/2026): about $10.30 a month before the free tier, about $5 if the job gets the free 240,000 vCPU-seconds and 450,000 GiB-seconds, which the billing account shares with other Cloud Run use. Storage, image, scheduler and secrets add under $1.

#### Turn on shadow mode

The code must be on `main` first: the image and every run check out `main`.

```sh
P=buffalo-projects-4ca32; R=us-central1
RUN=refresh-runner@$P.iam.gserviceaccount.com
TRIGGER=refresh-trigger@$P.iam.gserviceaccount.com
STATE=$P-refresh-state
BUCKET=$P.firebasestorage.app
IMAGE=$R-docker.pkg.dev/$P/refresh/refresh:latest

gcloud services enable run.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com --project=$P
gcloud artifacts repositories create refresh --repository-format=docker --location=$R --project=$P
gcloud builds submit deploy/refresh --tag=$IMAGE --project=$P

gcloud storage buckets create gs://$STATE --location=$R --uniform-bucket-level-access --public-access-prevention --project=$P
gcloud iam service-accounts create refresh-runner --display-name="Daily refresh job" --project=$P
gcloud iam service-accounts create refresh-trigger --display-name="Starts the daily refresh" --project=$P

# Shadow mode can read and cannot publish: these are all it gets.
gcloud storage buckets add-iam-policy-binding gs://$STATE --member=serviceAccount:$RUN --role=roles/storage.objectUser
gcloud storage buckets add-iam-policy-binding gs://$BUCKET --member=serviceAccount:$RUN --role=roles/storage.objectViewer
gcloud projects add-iam-policy-binding $P --member=serviceAccount:$RUN --role=roles/datastore.viewer --condition=None
for s in TYPESAFE_API_KEY ADMIN_EMAILS SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASS SMTP_FROM; do
  gcloud secrets add-iam-policy-binding $s --member=serviceAccount:$RUN --role=roles/secretmanager.secretAccessor --project=$P
done

# Seed the cache of paid decisions from the Mac, so the first run reuses them.
COPYFILE_DISABLE=1 tar --no-xattrs -czf /tmp/extraction-cache.tar.gz -C ~/.buffalo-projects/refresh/apps/web/.cache extractions event-source-pages.json
gcloud storage cp /tmp/extraction-cache.tar.gz gs://$STATE/extraction-cache.tar.gz

gcloud run jobs create daily-refresh --image=$IMAGE --region=$R --project=$P \
  --service-account=$RUN --cpu=4 --memory=16Gi --task-timeout=150m --max-retries=0 --tasks=1 \
  --set-env-vars=REFRESH_MODE=shadow,FIREBASE_ADMIN_ADC=1,SNAPSHOT_SOURCE=storage,REFRESH_STATE_BUCKET=$STATE,NEXT_PUBLIC_FIREBASE_PROJECT_ID=$P,NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=$BUCKET,NEXT_PUBLIC_SITE_URL=https://buffaloprojects.com,APPHOSTING_BACKEND=web \
  --set-secrets=TYPESAFE_API_KEY=TYPESAFE_API_KEY:latest,ADMIN_EMAILS=ADMIN_EMAILS:latest,SMTP_HOST=SMTP_HOST:latest,SMTP_PORT=SMTP_PORT:latest,SMTP_USER=SMTP_USER:latest,SMTP_PASS=SMTP_PASS:latest,SMTP_FROM=SMTP_FROM:latest

gcloud run jobs add-iam-policy-binding daily-refresh --region=$R --project=$P --member=serviceAccount:$TRIGGER --role=roles/run.invoker
gcloud scheduler jobs create http daily-refresh --location=$R --project=$P \
  --schedule="0 3 * * *" --time-zone=America/New_York --http-method=POST \
  --uri="https://run.googleapis.com/v2/projects/$P/locations/$R/jobs/daily-refresh:run" \
  --oauth-service-account-email=$TRIGGER

gcloud run jobs execute daily-refresh --region=$R --project=$P   # first shadow run now
```

To try a few sources first: `gcloud run jobs execute daily-refresh --region=$R --project=$P --update-env-vars=REFRESH_SHADOW_SOURCES=<source id>,<source id>` (with more than one, write `--update-env-vars=^@^REFRESH_SHADOW_SOURCES=a,b`).

#### Turn on live

Once, the rights to publish, then the switch. Live replaces nothing on the Mac; leave its schedule on as the fallback.

```sh
gcloud storage buckets add-iam-policy-binding gs://$BUCKET --member=serviceAccount:$RUN --role=roles/storage.objectUser
gcloud projects add-iam-policy-binding $P --member=serviceAccount:$RUN --role=roles/datastore.user --condition=None
gcloud projects add-iam-policy-binding $P --member=serviceAccount:$RUN --role=roles/firebaseapphosting.developer --condition=None
for s in UNSUBSCRIBE_SECRET CRON_SECRET INDEXNOW_KEY; do
  gcloud secrets add-iam-policy-binding $s --member=serviceAccount:$RUN --role=roles/secretmanager.secretAccessor --project=$P
done
gcloud run jobs update daily-refresh --region=$R --project=$P \
  --update-secrets=UNSUBSCRIBE_SECRET=UNSUBSCRIBE_SECRET:latest,CRON_SECRET=CRON_SECRET:latest,INDEXNOW_KEY=INDEXNOW_KEY:latest

gcloud run jobs update daily-refresh --region=$R --project=$P --update-env-vars=REFRESH_MODE=live
```

`storage.objectUser` covers the whole Firebase bucket, profile images included: the bucket has no uniform access, so IAM cannot narrow it to the snapshot folder. `datastore.user` reads and writes all of Firestore.

Digests email people outside the team, so they are their own decision: grant `roles/firebaseauth.viewer` on the project to `$RUN`, then `--update-env-vars=REFRESH_DIGESTS=1`.

#### Roll back

```sh
gcloud run jobs update daily-refresh --region=$R --project=$P --update-env-vars=REFRESH_MODE=shadow   # stop publishing; keep comparing
gcloud scheduler jobs pause daily-refresh --location=$R --project=$P                                  # stop it altogether
```

The Mac publishes at its next run; `launchctl kickstart gui/$(id -u)/com.buffaloprojects.refresh` runs it now (within 6 hours of a server success, run `scripts/refresh-data-local.sh --force` instead). A bad snapshot is rolled back like any other.

#### Rehearse with no cloud

With Docker, `REFRESH_STORE_DIR` stands a folder in for both buckets and only works in shadow mode. Publish a base into a folder with `pnpm --filter @buffalo/web snapshots publish --store-dir=<folder> --run-id=base`, then run the image with that folder mounted, `REFRESH_STORE_DIR`, `REFRESH_SHADOW_SOURCES`, `SNAPSHOT_SOURCE=storage`, `FIREBASE_ADMIN_ADC=1` and any bucket name in `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`.

### Snapshot archive

A publish keeps its newest 30 versions and deletes older ones. Every version since 11/16/2026 is also kept in a private bucket, `gs://buffalo-projects-4ca32-snapshot-archive/versions/`, because the full text of past postings can't be collected again. A Storage Transfer job, `snapshot-archive-daily`, copies new versions at 15:00 UTC and never deletes or overwrites. It doesn't depend on the refresh. `pnpm status` is red when a version older than 36 hours isn't archived; copy by hand with `gcloud transfer jobs run transferJobs/snapshot-archive-daily`. Before 11/16, job text exists only in git history, for some days.

### Records and alerts

- Every run writes `refreshRuns/<run id>` (status, summary, last 20 KB of log) and emails `ADMIN_EMAILS` on failure, or when it finds an earlier run that never finished.
- Jobs and events are independent. If one fails, the other is still validated and published, and the run ends as a failure naming `failedSources`, whether the other published, and the failed step's output.
- The 15:00 UTC `data-freshness` check is the backstop.

### Repository history backfill

The nightly `/api/cron/record-read` reads each repository's last 30 days. A repository is read when it's attached, by a person or an agent, and that first read goes back twelve weeks; projects attached before 12/14 got that once from `apps/web/scripts/backfill-repo-history.ts`, which also adds agent help to commits recorded earlier. It prints counts only.

```bash
secret() { gcloud secrets versions access latest --secret="$1" --project=buffalo-projects-4ca32; }
export FIREBASE_SERVICE_ACCOUNT_BASE64="$(secret FIREBASE_SERVICE_ACCOUNT_BASE64)"
# The sign-in app's credentials raise GitHub's limit to 5,000 an hour.
export GITHUB_CLIENT_ID="$(secret GITHUB_CLIENT_ID)" GITHUB_CLIENT_SECRET="$(secret GITHUB_CLIENT_SECRET)"
mise exec -- pnpm --filter @buffalo/web record:backfill-history             # dry run: reads GitHub, writes nothing
mise exec -- pnpm --filter @buffalo/web record:backfill-history --execute   # write; rerun until it prints "Done"
```

Writing is idempotent and resumable: it saves its place after each project (`recordReadCursors/history-backfill`) and carries on from there when GitHub stops it or `--limit=<n>` cuts it short. A second full run writes nothing.

### What deleted projects left behind

Projects deleted before 2027 left finished handoffs, handoff rules, team values and held addresses behind. This counts them, and deletes them only with `--execute`:

```bash
mise exec -- pnpm --filter @buffalo/web record:clean-deleted             # dry run: counts, writes nothing
mise exec -- pnpm --filter @buffalo/web record:clean-deleted --execute   # delete them; safe to run again
```

### Private repositories (GitHub App)

A private repository is read as a GitHub App of ours (`projectRecord/read/githubApp.ts`), on the repositories its owner installs the app on. Until the three values below are set in production, private repositories stay unread and nothing else changes.

1. Register the app at github.com/settings/apps/new: repository permissions Contents, Metadata, Deployments, Issues and Pull requests, each **Read-only**; no account or organization permissions; no webhook; "Any account" may install it. Nothing else is requested, so the app can never write.
2. Generate a private key on the app's page (a `.pem` file).
3. Put three values in Secret Manager and name them in `apphosting.yaml`: `GITHUB_APP_ID` (the App ID), `GITHUB_APP_SLUG` (the name in `github.com/apps/<slug>`) and `GITHUB_APP_PRIVATE_KEY` (the `.pem` as it is, or in base64). Grant access and roll out.
4. Check it: install the app on one private repository of your own, signed in to Buffalo Projects with that GitHub account, and attach the repository to a project (`buffalo.attach`). `history` comes back `read`, and the source shows as counting for the project's own people only.

**An app registered without Issues and Pull requests** keeps reading everything else, and a private repository's project says which of the two it can't see. To add them:

1. On github.com/settings/apps, open the app, then **Permissions & events**. Under **Repository permissions**, set **Issues** to **Read-only** and **Pull requests** to **Read-only**. Change nothing else: no write access, no account or organization permission, no webhook, no event. Save.
2. GitHub asks everyone who installed the app to approve the two permissions. Each owner approves on their own installation's page (GitHub, Settings, Applications, Installed GitHub Apps). Until an owner does, their repositories are read as before, without issues and pull requests.
3. Check it on a private repository of your own: approve, and after its next read the line under Waiting on goes away.

Public repositories need neither permission. Without a webhook, a handoff tied to an issue or a pull request closes at the repository's next read, the nightly one at the latest.

A token is made per read, for that one repository, and kept nowhere. It is made only for the person who attached the repository, while they are on the project and GitHub says the account they signed in with can read it. Uninstalling the app, or losing access on GitHub, stops the next read.

### Square sales

A project reads its sales from Square through Square's own sign-in (`projectRecord/connectors/square.ts`, `squareSignIn.ts`): each day's completed orders and takings, never a customer, a card or an item. Until both values below are set in production, Square is offered nowhere and nothing else changes.

1. Sign in at developer.squareup.com/apps with the account that should own the app, and create an app named Buffalo Projects.
2. Switch the app to **Production** (the switch at the top of its page). On **OAuth**, set the production redirect URL to `https://buffaloprojects.com/api/sources/square/callback`. Our code asks for `REPORTING_READ` and `MERCHANT_PROFILE_READ` at sign-in; there is nothing to tick, and neither can write.
3. Copy the **production** Application ID and Application secret from the same page. The sandbox pair won't work: the reader calls Square's live address only.
4. Put them in Secret Manager as `SQUARE_APPLICATION_ID` and `SQUARE_APPLICATION_SECRET`, and grant access. `OAUTH_ENCRYPTION_KEY`, which seals every source key, must already be there.
5. Before turning it on, add Square to the sources named on the privacy page (`/legal/privacy`) and in what an agent's sign-in page says it can read (`projectRecord/consentLines.ts`).
6. Name both values in `apphosting.yaml` and roll out.
7. Check it with a real Square account that has sales: Projects, Sources, Square, **Sign in at Square**, say yes. Compare a week with Square's own Sales summary, refund one order and compare again after the next read. Then unlink it, and see that Buffalo Projects is gone from the account's connected apps at Square.

A person stays connected while the nightly read runs. Square's access lasts 30 days and is renewed weekly; if Square refuses to renew it, the source says it needs reconnecting and the days already read stay. Unlinking the source, the person leaving, deleting the project and deleting the account each end the access at Square. If Square can't be reached then, the deletion still goes through and our copy is gone; the person can also end it in Square under their connected apps.

### Search engine notification

After the live API serves the new snapshot, the refresh runs `pnpm --filter @buffalo/web search:notify`, against the snapshot production served before (`--base-dir` in storage mode, `--base=HEAD~1` when bundled). It diffs previous and new data the way the sitemap does.

- Google is told of nothing. It is offered the pages named in `apps/web/src/lib/googlePages.ts` through `/sitemap.xml`, and `proxy.ts` asks Googlebot alone to leave every other page out. Until 1/1/2027 each refresh pushed up to 200 copied job pages at it.
- IndexNow (Bing, Yandex, others) gets one batch of every changed job, collection and event page.
- A missing key skips the send. A failed notification never fails the refresh; its pages wait for the next run.
- `--dry-run` prints what would be sent. `--backfill` announces every current page once.

One-time setup: put `INDEXNOW_KEY` (8 to 128 letters, digits, dashes) in `refresh.env` and in production (Secret Manager, named in `apphosting.yaml`), roll out, and confirm `/indexnow-key.txt` returns it. Check with `pnpm --filter @buffalo/web search:notify --dry-run`, then a first real run.

## Status

`pnpm status` answers "is anything broken, and what is waiting on me?" Code in `scripts/status/`; tests with `pnpm test:status`.

Not covered by `pnpm status`; re-measure fresh before quoting: search clicks (`seo gsc --site=buffaloprojects.com`), GA4 (consent gating undercounts), Firestore counts (accounts, Projects, claims, `alertEmailSubscriptions`), outside MCP use (`pnpm --filter @buffalo/web mcp:usage [--since 30d]`; quote readers, returning readers and real reads, never raw requests or callers; see [mcp](mcp.md#changing-mcp)), live coverage (`/api/jobs?limit=1`), and the published-job error rate (`apps/web/src/data/reports/jobs-accuracy-history.json`).

Visitors are counted two ways. The census (`apps/web/src/census/`, `/api/census`) counts every human page view without a cookie: a daily total per section, visitors once per connection per Buffalo day, and each visit's referring site. It is off for a decline, GPC or Do Not Track, and automated browsers are counted apart. App Hosting's CDN answers most page reads before the server sees them, and replaces every user agent with "Google", so server logs can't count people; the ping comes from the page. Server-side counters (`/go/` clicks, search demand) therefore tell a browser from a crawler by `Sec-Fetch-Mode` (`isLikelyBotRequest` in `lib/botTraffic.ts`), and run before the response is sent (`lib/within.ts`): work left for `after()` never finishes there. A `/go/` click must also start on one of our own pages (`Sec-Fetch-Site: same-origin`): on 12/21/2026, 2,278 clicks were counted in a day, mostly crawlers asking for the address directly from thousands of connections, so counts before that change are not people. No employer is shown a job's clicks until this count holds up beside the census for a few weeks. Reading "Google" as a crawler counted no click and no search from 11/30 to 12/19/2026. `logger.warn` prints in production; `logger.info` stays development-only. `pnpm --filter @buffalo/web census --search-clicks <n>` prints the week with agents beside it; pass Search Console's clicks for the same seven days, and the census's Google landings should come close. `GET /api/census` shows the address the server sees for you, to check the real one arrives. Weekly people and returns come from the browser, not the server: it keeps one value, the ISO week it was last counted, and on its first page of a new week sends whether it is new, back from the week before, or back after a gap. That lands in `censusWeeks/{week}`, at most three a day per connection. Declining analytics deletes the value. `GET /api/census` also returns the names of the headers that arrive.

### Searches that miss

The admin tab "Demand" lists "Looked for, not found" by kind. `pnpm --filter @buffalo/web data:demand` writes it in the daily refresh from `searchMissDays`, one record per Buffalo day, kind, and site or agent, and deletes records older than 30 days.

- A list page reports a search from the browser (`/api/search-miss`), as listed topic ids and an outcome. The Map and `/mcp` count on the server. All are off for GPC or Do Not Track; the site also for a decline. Crawlers and calls with `x-buffalo-client` are skipped.
- Found nothing, found one or two, or found more. For Organizations and the Events week, one match counts as found. Words that name nothing on the list are counted as "not on our list" and dropped.
- Not counted: `GET /api/jobs?q=` (the CDN answers it), `look_up_city_records` (an address can point at a person), `search_arts_awards`, further pages of a list, `newSince` checks, and browsing with no words or filters.
- The browser endpoint takes any listed id from anyone, 60 an hour per IP on each server, so a run of one topic from the site alone may be made up.

With `SEARCH_GAPS_OPEN=1` anyone can read the listed topics that missed on at least 5 different days and at least 10 times in 28 days, with counts rounded down to a ten. Off, the route is 404 and the tool is not in `tools/list`. When opening it: add `list_search_gaps` to `publicTools.json`, add a case to `apps/web/scripts/mcp-eval/cases.mjs`, then check production `tools/list`.

GA4 is the only other client-side analytics, and it loads only after a visitor accepts. What it may receive is fixed by the tracking plan (`apps/web/src/services/trackingPlan.ts`); `track()` takes no other name. It counts page views on public and sign-in pages, `source_opened` and `outbound_click`, `share`, and `sign_up` or `login` with the method; a builder's own pages are sent as `/b/:handle/:project`, never their handle, project or title.

## Sources

### Adding a job source

Discovery output is a candidate, not an approved source. Keep the source URL, tenant identity, location evidence, observation time and policy evidence. A search snippet discovers; the live feed verifies.

The runtime definition is `apps/web/src/jobs/sourceDefinitions.json`. `jobs/collectorConfigs.ts` parses it at load against each adapter's schema, so a bad key fails the first test run or build, not a refresh.

A candidate from the finder (`artifacts/source-candidates.json`) goes through the gate before it is registered:

```sh
pnpm jobs:gate --review-page                      # read and judge each candidate; write the page of those needing a person
pnpm jobs:gate --register --approve=<id>,<id>     # add every pass, plus the ones a person approved
```

The gate (`jobs/finder/gate.ts`) runs the refresh's collector and rules, then reads up to five would-be postings back from their pages with the accuracy audit's reader. It fails an opted-out employer, a paused or already-read board, a robots refusal, another company's board and a board with nothing in WNY. A healthy empty board passes. It asks a person when nothing on the board names the employer, a sampled posting is wrong, or none can be opened (ADP and other script-drawn boards). The first 50 `careers-page` sources need a person; the count is the `careers-page` entries already in `sourceDefinitions.json`, so never add one there by hand. `--register` writes the definitions, one coverage-log entry and its test's fingerprint, and does nothing the second time. `--registered=<id>` re-judges registered sources, to check the gate itself.

```sh
pnpm --filter @buffalo/web jobs:robots                                  # every active source against robots.txt
pnpm --filter @buffalo/web exec tsx scripts/refresh-jobs.ts --dry-run --source=<source-id>
pnpm --filter @buffalo/web exec tsx scripts/refresh-jobs.ts --dry-run --baseline-dir=<dir> --source=<ids>
```

- A dry run never publishes or certifies a deployment. A source can collect fine while the whole snapshot fails the drop guard; don't bypass the guard to pass an experiment.
- `--baseline-dir` points the dry run at a checksum-validated copy of the published snapshot files when git's bundled ones are older than production. It is rejected without `--dry-run`.
- A partial or capped read is an incomplete inventory, not evidence that missing jobs closed. Unknown costs are null, not zero.
- A sitemap that names no place (Rochester Regional Health) is read page by page for two days. After that a posting is skipped only if its page named a town in `TOWNS_ELSEWHERE` (`jobs/outsidePostings.ts`) on both days and it was never local; a seventh of those are read again each run. A posting that moves into WNY without a new date shows up within 7 days. Changing the place rules or the parser reads everything again; so does deleting `apps/web/.cache/outside-postings.json`. The report's `knownOutside` counts what was skipped.
- A source that moves to the employer's own career site keeps its `sourceId`, so job ids, slugs and first-seen dates carry over and nothing lists twice.
- Pay is shown only when the posting states it.
- To retire a source, set its `paused` entry in `sourceDefinitions.json` (`{ "pausedOn": "YYYY-MM-DD", "reason": "..." }`). Paused postings leave public reads.

Not collected: Workable's global feed (HTTP 429, no closure evidence), Haley RSS, SUNY campus directories and Oracle recruiting (internal-use per Oracle). Their collectors were deleted 12/11; git history has them.

Read 12/25 and left out: Dayforce boards (its terms bar copying or publishing what the site shows) and e3applicants boards (DATIS terms, the same). Frontline AppliTrack boards (school districts) are unread too: the last published terms (3/11/2026) barred robots, and nothing has replaced them. An employer on any of these can be listed when it gives permission or posts the job itself.

An employer based elsewhere is not in the filings the finder starts from. Gate its own careers site instead: a Phenom, Paradox, TalentBrew, SuccessFactors or sitemap source filtered to New York. `organizationAliases` must hold every company name its postings use (`VIOC`, `Genuine Parts Company`), or they are left out and the gate says so.

### Finding sources

```sh
pnpm jobs:find                       # every filed employer not read and not yet checked
pnpm jobs:find --hints=<file>        # [{ "name", "website"?, "careersUrl"? }]; the site must prove each
pnpm jobs:find --only="<filed name>" --force
```

It works from `src/data/employer-filings.json` (less the employers we read and those opted out), reads many employers at once with one request at a time per host, and writes `apps/web/artifacts/source-candidates.json` (not committed), so a stopped run resumes. A site counts only when its own words name the employer and put it in Western New York. A candidate is not a source: it is gated and reviewed before it is registered.

### The employer list

The finder starts from filings, so it never meets most employers. This list starts from open data instead: places on the open map (Overture Maps), benefit-plan filings of every size, payroll loans and state licenses, linked into one record per employer (`jobs/frame/`).

```sh
pnpm jobs:frame            # link the lists read last time (--fetch reads them again, about 1.5 GB)
pnpm jobs:frame:check      # visit each website not visited yet and record where it posts jobs, or why we can't tell
pnpm jobs:frame:check --learn --retry=no-openings-listed   # Jev reads the careers pages our own rules saw nothing on
pnpm jobs:gate             # judge what was found, as for any candidate
pnpm jobs:frame:report     # count it for the public and write the queue; run again after registering sources
```

- The list and each visit stay in `artifacts/employer-frame` (ignored by git): some small businesses carry a person's name. Two files are committed: `src/data/employer-frame.json` (counts, shown at `/data/jobs#coverage`) and `src/data/unread-employers.json` (employers that post jobs we don't read, each with its reason; `/employers` tells the employer that reason when it posts).
- Reasons are in `jobs/frame/deadLetters.ts`. Paycom, Paycor, UKG, BambooHR, Dayforce, Frontline and e3applicants are found and left unread because their terms forbid copying; Gusto answers with a bot check.
- The estimate of employers on no list compares benefit-plan filings with payroll loans (capture-recapture, Chapman's form, `jobs/frame/estimate.ts`), by size. It assumes the two lists miss employers independently, so read it as a guide.
- A map entry can carry a parent's or a franchisor's website. The candidate's `wnyCompany` is therefore false unless every opening on its board is local, and a person drops boards that belong to another company before `--register`.
- A full crawl looks up 30,000 names. It uses public DNS servers (`jobs/finder/web.ts`), because a home provider's stopped answering. Leave Workday tenants for a separate, slow run: volume from one address brings up its bot check for the refresh too.

### Repairing a source

`pnpm jobs:repair` (`--production` to start from the live source list) says what to do about each source the last refresh could not read: a wall needs the employer and is not probed; an address with no DNS record or no answer is waited out; a moved page is handed to the finder and the replacement gated, under the same `sourceId`, into `artifacts/source-repairs.json`. It changes no tracked file.

A source that suddenly lists far fewer jobs is held. The refresh first takes a second look (`jobs/secondLook.ts`): it opens each missing posting's page and clears the hold only if at least four in five say they are gone (404, 410 or a closed notice; a redirect or an unreadable page never counts), a second read of the listing agrees and the rest is within the drop guard. Each decision is in the report's `secondLooks`. What stays held needs a person and `--accept-drop`.

### robots.txt

Every job and event read checks the source's robots.txt in code (`apps/web/src/lib/http/robots.ts`, inside `fetchTextWithStatus`). A new source cannot skip it.

- Redirects a fetch follows itself are not rechecked. Adapters that follow redirects by hand check every hop.

When a source is blocked, never change the collector, URL, user agent or TLS client to get past a rule or challenge. Find an endpoint the same robots.txt allows (iCIMS portals read `/sitemap.xml`; SuccessFactors sites read `/search/` and each `/job/` page; Workday tenants whose search is challenged set `"discovery": "sitemap"` and read the board's robots-listed `siteMap.xml`, then each posting's detail), ask the employer for a feed or permission, or pause the source. Run `pnpm --filter @buffalo/web jobs:robots` after adding a source and before restoring a paused one.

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

Job sources left unread: Oracle-hosted boards (Dollar General: Oracle calls the endpoint internal-use), City of Buffalo, National Grid, GEICO, NBT, Ingram Micro, Alkegen, Integer (bot challenge or 403), UB and Buffalo State (robots disallows all), ECMC (UKG board disallowed), `governmentjobs.com` boards (robots disallows all but search engines; linked, never fetched). A partial Workday sitemap scan publishes the details it verifies. An omitted posting stays for at most five days from its own last check.

M&T Bank, General Motors, Audacy, Ryder, Winland Foods and Xylem use DirectEmployers. The refresh checks every page of New York results, groups local locations by employer requisition and checks the public record behind each job page. These are secondary listings. Their disappearance from the board does not establish that the employer closed a job. Canisius uses its Loxo board, Extra Space Storage its public Job Query API and Rochester Regional Health its careers sitemap.

## Audits

The jobs audit runs itself: the first refresh of each week runs `pnpm jobs:audit --weekly` on what the site was showing before that day's collection, and `publish_reports` commits the week's report, which the About page shows. A failed audit publishes nothing and doesn't stop the refresh; `seo:freshness` reports the check late after 9 days. The events audit is run by hand.

Both audits are read-only unless told otherwise, read each source one request at a time per host (1.5 s apart) as `BuffaloProjectsAccuracyAudit/1.0`, and never file issues, push or deploy themselves. An unreadable page is `unverifiable` with a reason, never counted as exact or as an error.

Flags: `apps/web/scripts/jobs-accuracy-audit.ts` and `apps/web/scripts/events-accuracy-audit.ts` (`pnpm jobs:audit`, `pnpm events:audit`).

Kill switches: `JOBS_ACCURACY_AUDIT=off` and `EVENTS_ACCURACY_AUDIT=off` exit without fetching. To take the public number down, remove its section from the About page; reports stay as history.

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

The week's errors are in the refresh log and in the report's `examples`: open two or three sources by hand. If the audit is wrong, fix the reader with a test and rerun `--write --replace`. Never edit a report's numbers by hand. Expect automated weeks to undercount prose-only employment types relative to a manual audit.

### Events: what is checked

Against the schema.org Event data on the source page (Meetup, Luma, Eventbrite, most calendar plugins):

- `removed` (404 or 410), `cancelled-still-listed`, `wrong-date`, `wrong-time`, `wrong-end-date` (multi-day source, single-day listing), `wrong-venue` (online vs in person, or no shared place words; a blank venue where the source names one is material).
- Across the whole population without fetching: likely duplicate pairs (report-only) and blank venues.
- A page with no matching event data is `unverifiable`, as are Eventbrite series pages and plain-text or ICS pages, so the automated rate undercounts those platforms.

Refresh-time checks that complement it:

- `pnpm --filter @buffalo/web events:refresh` reads each Meetup event page for its venue and each Luma calendar's item list for location.
- Every upcoming hand-curated row's cited page is re-read (`src/events/curatedCheck.ts`). A 404/410, a cancelled status, or a healthy Meetup calendar that no longer lists the date hides the row. A failed read never does. If more than 30% (and more than two) of one host's rows look removed in a run, none are hidden. Date and venue disagreements are flagged in `artifacts/events-refresh-report.json` and `data:triage`, not edited.
- Page reads are cached 20 hours and capped at 250 a run. `sourceCheckedAt` means only "the last time a refresh successfully read this event's source"; a failed read never sets it. The published `checkedAt` prefers it and event pages show it as "Last checked".

## Agent eval

`node scripts/agent-eval/run.mjs` runs the real Claude Code on the mistakes our agents keep making and grades what it did with today's `AGENTS.md`, skills and scripts. Run the cases a change should move before and after changing any of those. It spends the operator's Claude allowance, so CI doesn't run it. How to run it and add a case: [its README](../scripts/agent-eval/README.md). Longer conversations a person judges sit beside it, and [evaluations](agents/EVALS.md) says which to use.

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

### Shared pages

With `BUFFALO_FINDS_ENABLED=1`, any agent can call `share_find` on `/mcp` with the public `https://` link to an event, funding program, place to sell or organization we don't list. It lands in the same admin queue. The switch is separate from `BUFFALO_INBOX_ENABLED`, which is only about email: either works alone, and the queue shows both. Off, the tool is not in `tools/list`.

- We open the page ourselves with the safe public reader: private hosts are refused at every redirect, `robots.txt` is honored and size is capped. Nothing the agent said about the page is kept as fact. Its note is shown to the reviewer as unchecked, never sent to Jev and never published. Who shared it is not stored.
- It answers "we already list this" with the link, "queued", "already queued", "already checked" or why it was refused. A page a person decided can be shared again after 30 days.
- Limits: 10 an hour per IP, and 100 a day in total (`FINDS_GLOBAL_DAILY_LIMIT`). ChatGPT and Claude call from a few shared addresses, so their users share the hourly limit. Both live in `services/http/rateLimit.ts`.
- Jev picks lines from the page and every quote must be on it. Without `TYPESAFE_API_KEY` only the link and title are queued. If Jev fails or runs out of time, the page waits and an admin presses "Read the page now".
- Event drafts are approved one at a time, like a newsletter's. "Accept" on any other page publishes nothing: it records the decision and shows what to add by hand (for funding, a starter record for `funding/catalog.json`). "Reject" closes it. "Stop pages from <site>" also refuses that site from then on.
- The cleanup below also clears page text and notes after 30 days. Quotes, link and decision stay.

When opening it: add `share_find` to `publicTools.json`, add a case to `apps/web/scripts/mcp-eval/cases.mjs` (there is none while it is off), update the pages that say only `report_job_issue` writes (`composition/agentMarkdown.ts`, `llms.txt`, `agents.md`, `.well-known/buffalo.json`, `/developers`), then check production `tools/list`.

### Setup and switches

1. In Resend, add `in.buffaloprojects.com` (a subdomain), enable receiving, and add its MX record in DNS as the lowest-priority MX. Wait for verified.
2. Create a Resend webhook for `email.received` at `https://buffaloprojects.com/api/inbox/email`.
3. Set in production (Secret Manager, named in `apphosting.yaml`): `RESEND_INBOUND_WEBHOOK_SECRET`, `RESEND_API_KEY` (can read received mail), `TYPESAFE_API_KEY`, `BUFFALO_INBOX_ENABLED=1`, and `CRON_SECRET` if scheduling cleanup. Roll out, then send a test to an organization address and to `tips@` and confirm both appear.
4. Kill switch: unset `BUFFALO_INBOX_ENABLED` and roll out; webhooks are acknowledged and discarded. To stop Resend calling at all, disable the webhook there.
5. Cleanup: `GET /api/cron/inbox-cleanup` (bearer `CRON_SECRET`) purges expired content. It is not one of the Cloud Scheduler jobs; run it by hand.

Code is in `apps/web/src/inbox/` (contracts, signature, routing, sanitize, extract, intake, store, and `find*` for shared pages) and `app/api/admin/inbox/`.
