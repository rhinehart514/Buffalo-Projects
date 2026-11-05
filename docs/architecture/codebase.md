# Codebase map

Where behavior lives and how data reaches production. Checked against `main` on November 2, 2026. This is a source map, not a production certification. A module listed here can exist without being reachable or used.

## Domain ownership (`apps/web/src` unless noted)

| Area                                    | Owning code                                                                                                                          | Boundary                                                                                                                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Jobs                                    | `jobs/` (65 collector configs in `collectorConfigs.ts`; robots in `collectors/robots.ts`), `services/jobSearchService.ts`            | Source-backed openings; employers own applications. Pay only when the employer posted it; opt-outs in `jobs/employerOptOuts.ts`.                                          |
| Events                                  | `events/` (`feeds.ts`, `pipeline.ts`, `search.ts`), `services/jev.ts`                                                                | Reviewed event records with explicit occurrences and attribution. One engine, one search path.                                                                            |
| Change history                          | `changes/` (first-seen ledger, job history since 8/10, reposts)                                                                      | What appeared, changed or closed, and when. Feeds closed-job pages and reports.                                                                                           |
| Reports                                 | `reports/`, `src/data/reports/`                                                                                                      | Frozen monthly jobs editions (Aug–Oct 2026), the Tech Hiring Pulse, weekly accuracy audits.                                                                               |
| Organizations                           | `organizations/`, `packages/schema/src/organization.ts`                                                                              | About 120 pages built from job and event sources, plus claim, corrections, briefs, offerings and team. Claims are reviewed by hand.                                       |
| Spaces                                  | `spaces/`                                                                                                                            | Operator-approved access, capability, publication and requests (469 Franklin).                                                                                            |
| Cohorts and the weekly night            | `cohorts/`, `incubator/weeklyNight.ts`                                                                                               | Groups, sessions, invitations, the Tuesday schedule and its cancellations.                                                                                                |
| Builders and profiles                   | `composition/publicBuilder*`, `domain/builderContract.ts`, `domain/builderHydration.ts`, `domain/builderUrlSafety.ts`, `/b/[handle]` | Public profile projection. Owners control what shows.                                                                                                                     |
| Projects and WorkEntries                | `packages/schema/src/index.ts`, `projects/`, owner-authorized builder APIs                                                           | Work and evidence stay under their owners' control.                                                                                                                       |
| GitHub import (the Grid)                | `projectImport/`, `/app/import`, `/grid/[token]`                                                                                     | Reads a builder's repos, nightly checks, owner choices, share links, handoffs (`fix`/`check`).                                                                            |
| Vouches and engagements                 | `vouches/`, `/vouch/[token]`, `projectEngagements/` ([design](../design/project-organizations.md))                                   | Named, consented statements about work, and an Organization's role in a Project. Never transfers authority.                                                               |
| Weekly output, asks, exhibits, ship log | `weeklyProduction/`, `projectAsks/`, `exhibits/`, `shipped/` (`/shipped`)                                                            | Records that reference Projects. Public only after owner approval.                                                                                                        |
| Opportunity to action                   | `opportunityActions/`, `/start`, `/app/actions` ([operations](../runbooks/opportunity-to-action.md))                                 | Source-checked offers/build invitations, working starters, private owner Projects/WorkEntries, agent drafts and separately verified outcomes.                             |
| Regional acquisition (local operator)   | `regionalDiscovery/`, `scripts/regional-discovery.ts` ([operations](../runbooks/regional-discovery.md))                              | Recursive public-source frontier, reusable integrations, evidence graph, change history and agent maintenance. Separate local index; no production publication authority. |
| Discovery and private watches           | `intelligence/` ([details](../intelligence/README.md)), `/chat`                                                                      | Accountless mixed search with source evidence, plus private saved intentions.                                                                                             |
| Alerts and email                        | `alerts/`, `searchNotifications/`, `services/mailConfig.ts`, `services/mailer.ts`                                                    | Saved searches and email-only alerts (double opt-in). Mail goes through Resend if `RESEND_API_KEY` is set, otherwise SMTP.                                                |
| Inbox                                   | `inbox/` ([ops](../operations/buffalo-inbox.md))                                                                                     | Forwarded newsletters into the events review queue.                                                                                                                       |
| Operations                              | `ops/`                                                                                                                               | Refresh runners and lease, data-freshness and deploy-lag checks.                                                                                                          |
| Vision page                             | `buildSeason/`, `/vision`                                                                                                            | Public "what we're building" pieces with per-piece notify sign-up.                                                                                                        |
| Public composition                      | `composition/`, `map/`, `app/mcp`                                                                                                    | Read projections of public records. Not a canonical store.                                                                                                                |
| Shared capability contracts             | `packages/module-contracts` and runtime packages                                                                                     | Module interfaces. A declared capability doesn't prove a route is wired.                                                                                                  |

Shared Builder contracts and persisted hydration schemas live in `domain/builderContract.ts`; Project wire contracts, WorkEntry and vouch contracts live in `@buffalo/schema`; `domain/projectContract.ts` adds the private stored Project and invitation contracts. Public/browser projections keep explicit allowlists. Firebase client configuration lives in `services/firebaseConfig.ts`, with separate Auth (`firebaseAuthClient.ts`) and Storage (`firebase.ts`) entrypoints; both use `firebaseEnvironment.ts`, as does environment verification. Admin configuration is snapshotted on import and SDK initialization remains lazy. Outbound mail configuration belongs to infrastructure, with feature templates calling `configuredMailer` and SMTP using the supplied configuration. Artifact contracts, parsing and extraction live in `services/artifacts/`; `services/remoteResponse.ts` bounds and decodes provider responses for artifacts, Gemini and Linear.

## HTTP boundary

`apps/web/src/lib/http/` owns API serialization, body admission, credential selection, rate limiting, same-origin checks, cron bearer checks, OAuth connections and authenticated browser transport. Feature HTTP adapters supply their credential mode and response-disclosure policy. Public/private cache values, legacy malformed-body responses and provider scopes remain explicit compatibility choices; domain authorization and workflows stay with their current owners. Browser session-cookie writes are serialized and checked before navigation.

## How data reaches production

1. **Refresh.** `scripts/refresh-data.sh` runs daily at 7:17 AM on Jacob's Mac via launchd (`scripts/refresh-data-local.sh`). The Vercel Sandbox runner exists but isn't active. The refresh collects jobs and events, then validates them, including a unit-test pass over the new data.
2. **Publish.** With `SNAPSHOT_SOURCE=storage` (the current setting), validated snapshots go to Cloud Storage as a versioned set. The refresh then calls `VERCEL_DEPLOY_HOOK_URL`, and the build hydrates `src/data/*.json` from the current version before `next build`. Events can also go live without a deploy (`events/liveRecords.ts`). Jobs are 7–8 MB and ship with the build. See `src/data/snapshotStore.ts`.
3. **Verify.** The refresh waits until the live API serves the new snapshot. Then it sends saved-search digests and notifies Google's Indexing API and IndexNow.

**The JSON snapshots committed in `src/data/` are not the live data.** In storage mode they stop updating. As of 11/2, git held 1,762 jobs dated 10/29, while production served 2,768 from 47 sources. Measure coverage from the live API (`/api/jobs`, `coverage` field) or the latest published version, never from git.

**Failure boundaries are separate:** collection, validation, publish, deploy and the live check. A failed source request is not evidence that its jobs closed. A source that suddenly drops is held until a person reviews it (`--accept-drop`). If any validation test fails, nothing publishes, and the site keeps serving the last good data. That happened from 10/30 to 11/2, when tests broke on that day's data.

Keep these timestamps distinct: `generatedAt`, source observation, query time and deployment time.

## Agent interfaces

See [Public MCP](public-mcp.md).

- **`/mcp`** is the canonical accountless endpoint. On 11/2 it served 22 read tools: jobs, events, organizations, Spaces, cohorts, asks, exhibits, weekly outputs and the vision.
- **`/api/jobs/mcp` and `/api/events/mcp`** stay as compatible single-domain endpoints.
- **`/api/mcp`** is the organization-key Discovery service.
- **`/network-mcp`** fails closed: there's no OAuth adapter.
- **`apps/mcp` and `apps/cli`** are the owner-authorized builder tools.

Owner wire contracts live in `packages/schema/src/` (`building`, `projectModel`, `agentDelegation`, `projectImport`, `workEntryWrites`, and widget projections). CLI and MCP share authenticated transport, response parsing, never-list reads, Project creation requests and revision retries through `packages/project-client`. `packages/scanner` owns discovery identities and merging; adapter-specific key spelling stays compatible. The core package exposes focused `projects` and `sync` subpaths.

Local quick, deep, push and deploy check profiles are defined in `scripts/check-plan.mjs`. Their callers retain their existing release policies; Vercel builds by default and runs the deploy gate only with `BUFFALO_DEPLOY_GATE=full`.

## Integration points

Coordinate changes to:

- `packages/schema/src/index.ts`
- the public MCP factory
- Firebase rules and indexes
- navigation (`components/public/publicNavigation.ts`)
- dependency locks
- `scripts/refresh-data.sh`, `scripts/vercel-build.mjs` and `vercel.json`

Domain work can proceed around them.

## Known structural risks

- **Validation can block publishing.** Tests that depend on the day's data can stop the whole refresh.
- **Firestore reads can drop.** Public read models (organizations, Spaces, cohort sessions) read Firestore over REST. Since 11/2 they retry once on dropped connections. Org detail pages are uncached, and `/organizations` takes about 3.5s on every load.
- **The Mac runner needs real secrets.** Its env file was found holding redacted placeholders (`[SENSITIVE]`) from `vercel env pull`. That pull cannot read Vercel's sensitive variables. The mailer and refresh script now flag placeholders. The real values must be entered by hand.
