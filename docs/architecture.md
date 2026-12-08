# Architecture

Who owns what in `apps/web/src`, and the rules that keep it true. Word meanings and what people see: [product](product.md#nouns). Release, refresh runners and audits: [operations](operations.md). Agent endpoints and tools: [mcp](mcp.md). Find the owner here before creating a file; if nothing fits, add the row (and any storage rule in `scripts/check-architecture-boundaries.mjs`) in the same change.

Paths are under `apps/web/src` unless they start with `apps/`, `packages/` or `scripts/`.

## Domains

| Domain                    | Owns                                                                                                                              | Rules                                                                                                                                                                                                    |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Jobs                      | `jobs/` (`sourceDefinitions.json`, `collectorAdapters.ts`, `refreshJobs.ts`, `publicRead.ts`), `queries/jobCollections.ts`        | Source-backed openings. Pay only if the employer posted it. Opt-outs in `jobs/employerOptOuts.ts`                                                                                                        |
| Events                    | `events/` (`sourceAdapters.ts`, `readContext.ts`, `refreshEvents.ts`, `occurrence.ts`), `time/`, `adapters/`                      | One engine, one search path. Reviewed records with explicit occurrences                                                                                                                                  |
| Change history            | `changes/`, `reports/`                                                                                                            | First-seen ledger, reposts, frozen monthly editions, accuracy audits                                                                                                                                     |
| Organizations             | `organizations/`, `publicData/`, `packages/schema/src/organization.ts`                                                            | Pages from job and event sources, plus claims, Offerings, Adjustments, reply links, a team. Claims reviewed by hand                                                                                      |
| Spaces, Cohorts           | `spaces/`, `cohorts/`, `incubator/weeklyNight.ts`                                                                                 | Public pages read-only. The Tuesday schedule lives in `weeklyNight.ts`                                                                                                                                   |
| Builders                  | `builders/`, `domain/builderContract.ts`, `composition/publicBuilder*`                                                            | Name, handle, picture, one line, account lifecycle and deletion                                                                                                                                          |
| Profile                   | `profile/`, `profile/public/`                                                                                                     | Composes, stores nothing. Mounted at `/app`                                                                                                                                                              |
| Record                    | `record/`                                                                                                                         | Computes Statements from evidence, stores nothing                                                                                                                                                        |
| Work                      | `projects/`, `projects/skills/`, `packages/schema/src/index.ts`                                                                   | Projects and WorkEntries stay under their owners' control                                                                                                                                                |
| Project model             | `projectModel/`                                                                                                                   | Private live picture of a Project: goals, parts, next moves, Brief                                                                                                                                       |
| Project record            | `projectRecord/`, `/api/projects`, `/api/agent-keys`, `apps/mcp/src/recordTools.ts`                                               | One Project id shared by people and agents: Sources, Events, Loops, scoped agent keys. Storage only in `store.ts`                                                                                        |
| Project asks              | `projectAsks/`                                                                                                                    | An ask is its own record on a Project, public only by exact approved words                                                                                                                               |
| Grid                      | `projectImport/`, `/app/sources`, `/grid/[token]`                                                                                 | GitHub and address evidence, nightly checks, sharing, Stage                                                                                                                                              |
| Exchanges                 | `exchanges/`                                                                                                                      | Dated two-party moves. Responses to asks live on the Project                                                                                                                                             |
| Engagements               | `projectEngagements/`                                                                                                             | Credits: a role in a Project, confirmed by both sides                                                                                                                                                    |
| Calls                     | `calls/`, `doors/`                                                                                                                | What one person's work could go to. Stores nothing                                                                                                                                                       |
| Wants, Background, Papers | `wants/`, `background/`, `papers/`                                                                                                | Private to the owner                                                                                                                                                                                     |
| Notices                   | `notices/`, `/api/cron/record-notices`                                                                                            | One message per new piece of news                                                                                                                                                                        |
| Teams                     | `teams/`                                                                                                                          | Up to twenty people; membership is one document per person                                                                                                                                               |
| Interest                  | `interest/`                                                                                                                       | One person's "tell me", expires in 90 days                                                                                                                                                               |
| Waitlist                  | `waitlist/`, `domain/profilesBeta.ts`                                                                                             | The profiles beta line; the owner admits by hand                                                                                                                                                         |
| Connections               | `connections/`                                                                                                                    | Vercel and Stripe numbers posted as Results; read-only                                                                                                                                                   |
| Agent skills              | `agentSkills/`, `apps/cli/src/skillsCommand.ts`                                                                                   | Names and descriptions only                                                                                                                                                                              |
| Agent delegation          | `agentDelegation/`                                                                                                                | Starts a person's own agent, at their cost                                                                                                                                                               |
| Email door                | `emailDoor/`                                                                                                                      | The only way in: one email, intents in `emailDoor/intents.ts`                                                                                                                                            |
| Alerts                    | `alerts/`, `searchNotifications/`, `services/mailer.ts`                                                                           | Saved searches and the daily digest                                                                                                                                                                      |
| Citation kit              | `citations/`                                                                                                                      | One occupation as a pasteable paragraph                                                                                                                                                                  |
| Funding                   | `funding/` (`catalog.json`, `fit.ts`, `sourceCheck.ts`, `mcp.ts`), `/funding`, `scripts/check-funding-sources.ts`                 | Reviewed programs for founders; every fact and eligibility rule a verbatim quote from the organizer's page, re-read by `pnpm funding:check`. Fit answers stay in the browser; nothing applies for anyone |
| Federal money             | `funding/federal/`, the federal section of `/funding`                                                                             | Grants.gov open calls joined to USAspending awards in the eight WNY counties, read live and cached twice a day; source figures only, opt-outs hold                                                       |
| Places                    | `places/`, `apps/web/public/places/`                                                                                              | One licensed photo per town, credit always shown; none when the photos are weak                                                                                                                          |
| Marks                     | `organizations/marks.ts`, `organizations/markPicker.ts`, `apps/web/scripts/fetch-organization-marks.ts`, `apps/web/public/marks/` | A logo from the organization's own homepage, fetched by hand; never an opted-out employer's                                                                                                              |
| Public records            | `publicRecords/`                                                                                                                  | Records that precede listings, counts only                                                                                                                                                               |
| Regional acquisition      | `regionalDiscovery/`, `apps/web/scripts/regional-discovery.ts`                                                                    | Local index, no production publication authority                                                                                                                                                         |
| Inbox                     | `inbox/`                                                                                                                          | Forwarded newsletters and person-hosted events into one review queue                                                                                                                                     |
| Public composition        | `composition/`, `map/`, `app/mcp`                                                                                                 | Read projections, never a canonical store                                                                                                                                                                |
| Distribution              | `distribution/slack/`, `events/wnyPulse/`                                                                                         | Applications over Events and Jobs; own admission, never facts                                                                                                                                            |
| Operations                | `ops/`                                                                                                                            | Refresh runner, lease, freshness and deploy-lag checks                                                                                                                                                   |
| Vision                    | `buildSeason/`, `/vision`                                                                                                         | Public "what we're building" pieces                                                                                                                                                                      |
| Web UI                    | `components/ui/`, `components/patterns/`, `tokens/`, `styles/`, `cosmos/`                                                         | Rules in the `design-system` skill, index in `components/INDEX.md`                                                                                                                                       |
| Contracts                 | `packages/schema`, `packages/module-contracts`, `packages/project-client`, `packages/scanner`, `packages/projectmd`               | Wire contracts shared by web, CLI and MCP                                                                                                                                                                |

## Domain rules

### Jobs and Events

- What a posting states is read by code, never a model: `jobs/postingStatements.ts` keeps each fact with its quote and drops any whose quote is not in the published text. A field publishes only above 95% held-out precision (`jobs/evalFloors.ts`).
- A failed source request is not evidence a job closed. A source that suddenly drops is held for a person to review.
- What an Organization says is applied at read time, never copied into a source snapshot: `jobs/organizationRecord.ts` and `events/organizationRecord.ts` read through `composition/organizationRecord.ts`. Its published job and event Offerings join as `organization-posted`; its Adjustments close, correct or annotate a source's record (ADR, 11/15).
- Event feeds are never edited. Events and Jobs readers capture one snapshot per operation (`readEventContext`, `jobs/publicRead.ts`).

### Organizations

- An Organization speaks through one Team; a Team speaks for at most one Organization (ADR, 11/15). Team membership issues a `steward` grant signed `team:{teamId}`; leaving revokes only that grant. Grants are the only authority over the record, never membership.
- The record is edited where it is read: the public page stays cached and identical for everyone, and a signed-in grant holder's browser asks `GET /api/organizations/[idOrSlug]/team` for controls (ADR, 11/18).
- One answer per role, stored on its Adjustment and read only through `organizations/roleAnswers.ts`. A correction never closes a role; only an answer does.
- Reply links (`/ask/[token]`): the token's SHA-256 keys `employerReads`, closed to clients by `firestore.rules`. Nothing is public until the employer presses Publish; answers show for 30 days. Answering is the claim: auto-granted only to a verified address on the Organization's own website domain, otherwise reviewed.
- `/manage/**` is retired and redirects to `/app/team` (ADR, 11/15).
- A signed-in person can host an event; it goes through the Inbox as a `person` message and publishes only when an admin approves it, as "Hosted by <name>". Their uid never reaches the record (ADR, 11/18).

### Record, Profile, Background

- A Profile stores nothing (ADR, 11/13). It composes what other domains hold in one owner-scoped read, `GET /api/builder/profile` (`profile/read.ts`, wire shape `profile/readContract.ts`). A new fact belongs to the domain that owns its evidence.
- A Profile starts from the person, not a project (ADR, 11/13): Wants, Background, then anything they would put their name to, including an idea with no address.
- A Pulse reads public projections only: never a private WorkEntry, private Project or unconfirmed credit. No number ranks people.
- A Statement fades as its check ages (full weight today, floor after 30 days) and is never hidden for being old. Since-visit state lives only in that browser's localStorage.
- Background is the person's own lines, private, replaced whole, never read by a model. Contact lines are dropped before anything is kept. Past roles reach the Public page only if the owner turns that on.
- The Profile never reads a private WorkEntry to show someone else. Nothing on a Track is inferred.

### Work, Grid, Stage

- A Project and its evidence are two records tied by one stored id (ADR, 11/13, amended 11/24): the Grid stores each entry's Work Project id (`projectImport/workProject.ts`). Never tie by repository or by name. Everything an outsider does attaches to the Work Project id.
- A Stage is proven, never typed (ADR, 11/13). `projectImport/productState.ts` is pure; revenue and user Results are listed in `productStateKeys.ts`. The typed phase is retired from inputs. Elsewhere Stage is read from the public repository tied by id (`projectImport/projectStage.ts`).
- Quiet is a modifier: nothing moved in 30 days. A site check running is not movement.
- Checking an address with no account (`projectImport/addressCheck.ts`, `/check`, MCP `check_project_address`) runs the same `productState` on what the address shows right now and stores nothing. It reaches Live at most: Used and Paid need the owner's record. Each line names its source and states a fact, never advice. A pasted address is read only over http(s) on a public hostname; every redirect hop and every name's resolved addresses are checked, and a private, loopback or link-local address is refused before anything is sent. Ten-minute memory per address, 30 checks an hour per visitor, 240 fresh checks an hour per server.
- A teammate sees an Imported project only at sharing level team or wider. Opens and answers count only on the owner's own view.
- Pictures are fetched server-side and served from our origin; `projectImport/picture.ts` refuses any address that is not public https, on every redirect hop.
- Project model: a goal's number changes only from an observation or an owner's report. Owners and co-owners change anything; collaborators only propose next moves.
- Shown skills (`projects/skills/`): a person confirms a skill from an exact line in their own WorkEntry. The `skillLedger` is an index, never evidence or authorization. A non-owner needs the chosen audience and a public WorkEntry on a visible Project. A skills failure leaves the rest of the record available.

### Project record

- One Project id, top-level in `projectRecords`, with no storage owner. Every owner is equal; viewers read. A project keeps at least one owner; when its last owner's account goes, it turns private and archived instead of disappearing.
- Repos, deploys, sites, devices, stores, businesses, docs and tools are Sources. `recordSourceKeys` holds one normalized key per Source, so one thing belongs to one Project.
- Everything that happens is an Event. Its id is a hash of the project, the actor and the caller's `clientId`, so a retry never duplicates; the same `clientId` with different content is a conflict. Every Event starts private.
- Kinds share storage, not behavior (`EVENT_KIND_RULES`): who may write a kind, whether it opens a Loop, whether a newer one supersedes it (`recordLatest`), whether it expires, whether it can ever be published. A key's decision is a proposal only a person closes.
- A Loop is anything open (finding, task, question, decision): `open → claimed → closed`. A claim is a lease that lapses. `needs: person` loops never close from a key.
- An agent key (`recordAgentKeys`, token `bpk_<id>.<secret>`) belongs to a person, carries a label and scopes, can be limited to projects, and is revoked alone. It reaches only projects its holder is on, the moment they are on them. Publishing and membership are never scopes. The old account key still works as one unlabeled agent.
- `authorize()` in `core.ts` is the one rule for private project data. State, stage, attention and the portfolio are folded from Events and Loops (`foldState`) and cached until anything newer is recorded (five minutes at most); public Stage counts only Sources the owner marked as counting publicly.
- People read and act on the record in two screens, signed in and behind the same gate. `/app/portfolio` is Projects: one bar of every project by condition (your call, failing, at risk, stalled, moving, steady), the calls only a person can make answered in place, and one sortable row per project of the same marks (condition, stage, health from real checks, open work by severity, new since you looked, next, momentum). `/app/today` redirects there. `/app/p/[projectId]` is one project: those marks, open work by severity, decisions, and history with an agent's bursts folded into one line; checks, links, people, status and the public page sit in the side. Only serious work nobody took for a day, failing real checks and questions reach a person; the rest stays in the work list. The marks live in `src/projectRecord/ui/signals.tsx`. Screens poll every 15 to 20 seconds; nothing on them is public.
- Each project carries a brief (`brief` on the project: lines, boundaries, version). People write and accept lines and set boundaries in `changeBrief()`; agents only propose lines. Boundaries (repo, site, users, money, outreach, public: free, undo, ask, never) default by stage and status (`boundariesFor()` in `packages/schema`); the record enforces what passes through it: a `request` for a Never surface is refused, a request opens a loop only a person answers (answering records Approved or Declined), and an agent's status change is refused. An agent that cites an older brief (`x-buffalo-brief`, read in `recordRoute()`) is turned away on writes in `authorize()`; `recordBriefReads` keeps which version each key last read. Per item, `authorizeLoopAction()` lets an agent take its own work, work handed to it and unhanded work other agents or sources raised, never a person's unhanded work. `nextStageOf()` lists what stands between a project and its next stage.
- Capabilities beside the core keep their own storage in named stores next to `store.ts`, built on its helpers (`recipeStore.ts`, `watchStore.ts`, `signalStore.ts`, `pipelineStore.ts`, `outcomeStore.ts`, `proofStore.ts`, `askLinkStore.ts`); `scripts/check-architecture-boundaries.mjs` allows only `store.ts` and `*Store.ts` there to name record collections. What follows a close runs from `afterClose.ts` once committed (recipes, pipelines), signals are written inside the record's own transactions, the nightly watches run from `/api/cron/record-watches`, and the board and project page mount each capability's panel through `ui/Extras.tsx`.
- Handoffs: an open item can be handed to a person or one of their agents (`assignee`). A `recordInbox` document per handed item makes `GET /api/projects/inbox` one query for a runner; `buffalo.inbox` and `buffalo.hand` are its MCP tools.
- Skill runs (`recordRuns`): one skill, one runner (a person's agent), every project or a group; each project gets a task handed to the runner, and results come back as checks named after the skill. A schedule repeats daily or weekly, sent when anyone reads runs or a runner reads its inbox. Agents report their skills from their own SKILL.md files (`PUT /api/agent-keys/self/skills`, `buffalo skills sync`); `buffalo work` with an agent key runs what is handed to it.
- Trends: each project keeps one line per day (`recordState/trend`: stage, open, serious, opened, closed, checks passing, activity) written when its state refolds and the day's line moved. Groups (`groups`) are owner-named sets of projects; the board sums them.
- `scripts/project-record-backfill.ts` maps today's records onto the record without writing, and fails unless every row lands in exactly one bucket.
- `projectRecord/migrate.ts` applies that plan through the store: idempotent by stable ids, attributed to where each row came from (a person, the account key, the repo source, the migration system job), private, and undone only for projects nobody has touched since. Procedure in [operations](operations.md#project-record-migration).

### Asks, Exchanges, Credits

- Only the Project's owner publishes an ask; an agent key can save drafts, resolve and withdraw. Editing words makes an ask a draft again. An ask is public only where the Project's page is public, and every public read re-checks that the stored words are the approved ones.
- A response to an ask is an Exchange kept on the Work Project (`exchanges/projectStore.ts`, collection `projectExchanges`). Every owner and co-owner reads it; a collaborator sees none; an agent key can read but never respond. A response grants nothing and credits nobody.
- Asks about a known Organization's job are pooled; the employer sees a count only from five people up, never who asked.
- Buffalo Projects sends nothing itself: every Exchange link is passed on by a person. The other side acts from a link with no account (`/x/[token]`, `/q/[token]`).
- A Credit needs both sides' opt-in. Either side can take it back, and then it shows nowhere (ADR, 11/18). Nobody signs for both sides. A person proposes only from a published open ask on a Project that is not theirs.
- A public read never shows an unconfirmed credit. Authority per side: `projectEngagements/authority.ts`.

### Calls, Wants, Papers, Notices

- A Call never says more than its source; pay and dates are quoted or absent. A private project fits nothing. Where a Call stands is derived from Exchanges and Papers each time.
- Wants order Calls and fade after 30 days unless said again. Papers store which paper a person holds and until when, never the number on it.
- Notices are the one email a builder gets, sent hourly by `/api/cron/record-notices`: exchange and ask news, plus their record's person signals from the last 25 hours they haven't seen (newer than when they last opened that project): a request or question waiting on them, work handed to them, work they wrote coming back. A per-person cursor (`signalsAfter`) keeps any news from going out twice. Agent decisions and every request or question reach the owners as signals; so does a high or critical task the record raised itself with nobody holding it (a nightly watch that came back). Notices send nothing unless `RECORD_NOTICES=1` (the maintainer's call: it emails account holders), hold news to one message per four hours, and never hold a question.

### Teams, Interest, Waitlist

- A team owns no projects. Invite links last fourteen days and are shown to the inviter, never emailed. Membership leaves with the account.
- Interest is written only when the person presses a button, never inferred from views, and expires 90 days after it was last said. Teams see counts, and a name and note only where shared. No contact export.
- Waitlist: only `waitlist/store.ts` reads or writes `waitlistEntries`. Only the owner admits, by hand, never automatically. Place is shown only to its person; the public count is null below 25.

### Connections, Agent skills, Agent delegation

- A Connection holds a read-only key sealed with `encryptField` (AES-256-GCM, bound to the uid), never returned, logged or put in a Result. Stripe takes restricted `rk_` keys only. It posts Results through the Grid's write path, visible only to the owner and team unless the owner shared that column. Disconnecting deletes the credential and what it posted.
- Agent skills: only name, description and result keys are sent; instructions stay on the machine. Last run and pass rate are derived from Results and hand-offs, never stored.
- Agent delegation is the one place Buffalo acts outward for someone, through a connection they made. Only the connection's owner starts, accepts or rejects work. The agent is told to open a draft pull request, never merge, deploy, send, publish, spend or touch production data. We never run an agent or pay for compute.

### Federal money

- Read live from Grants.gov and USAspending (`funding/federal/fetchers.ts`), cached twelve hours (`funding/federal/cachedRead.ts`), and streamed into `/funding` below the programs so a cold read never holds the page. A source that fails empties its part and says so; nothing from an earlier read stands in for it. A total outage is never cached.
- A call's WNY track record is what its own Assistance Listings paid WNY recipients in the window, and how much of that went to recipients USAspending classes as small businesses. It ranks calls; it never says anyone qualifies.
- Recipient names are as the federal government publishes them; an opted-out employer's awards are dropped.

### Public records, Alerts, Email door

- Public records keep only what the source states, with provenance and a first-seen ledger. Only region and county counts publish, labelled as records, never jobs; no business is named. They publish under their own optional store pointer, never the main snapshot pointer.
- The digest also carries matches for live "tell me" interests, once each. The old double opt-in sign-up is retired; its stored subscribers still work.
- Firestore denies all client access to `emailDoorRequests`.

## How domains depend

- Grid owns Imported projects, Sharing levels, Results and Stage. Profile and Teams read them and write back only through the Grid's own routes.
- Work owns Projects and WorkEntries. The Grid's stored id is the only tie between a Project and an Imported project.
- Exchanges owns every dated two-party move. Send, Open and agreements are the Profile's words for kinds of Exchange. Notices reads from Exchanges and nothing from the Profile.
- Project asks decides when an ask takes responses; Exchanges stores them; the Profile lists them under the ask.
- Jobs, Events and Doors feed Calls; Calls feeds the Profile. Wants order Calls; Background is read against published roles for its owner only.
- Grid, Exchanges, Wants and Papers each compute their own Statements; Record orders and fades them.
- Connections post Results through the Grid. Grid and Agent delegation feed Agent skills' last-run read.
- Organizations owns Offerings and Adjustments; Jobs and Events read them. Teams links to an Organization but never writes its record.
- No domain owner imports the Profile; only routes do. `components/ui` and `components/patterns` import only `components/`, `lib/`, `icons/`, `styles/`, `tokens/` and `utils/`.
- Enforced in `scripts/check-architecture-boundaries.mjs`, with policy in `composition/architecturePolicy.json` and `packages/architecture-policy.json`.

## How data reaches production

- **Refresh.** `scripts/refresh-data.sh` runs daily from a local launchd runner (`scripts/refresh-data-local.sh`). It collects jobs and events and validates them, including a unit-test pass over the new data. Mechanics: [operations](operations.md#refresh).
- **Publish.** With `SNAPSHOT_SOURCE=storage`, validated snapshots go to Cloud Storage as a versioned set and the refresh rolls out App Hosting on `main`. The build hydrates `src/data/*.json` from the current version (`data/snapshotPointer.ts`, `composition/publicReadsSnapshots.ts`). Large files are read from disk by `data/bundledSnapshots.ts`, not imported. Events can go live without a deploy (`events/liveRecords.ts`).
- **Verify.** The refresh waits until the live API serves the new snapshot, then sends digests and pings search indexes.
- If any validation test fails, nothing publishes and the site keeps the last good data. Collection, validation, publish, deploy and the live check fail separately.
- Keep `generatedAt`, source observation, query time and deploy time distinct. The committed `src/data` JSON is not live: see [AGENTS.md](../AGENTS.md).

## HTTP boundary

- `lib/http/` owns API serialization, body admission, token verification, rate limiting, same-origin and cron-bearer checks, OAuth connections and authenticated browser transport.
- `builders/{requestAuth,requestIdentity,request}.ts` apply account lifecycle, verified-email sync and credential choice. Domain authorization stays with the domain.
- Shared source acquisition (`lib/http/collection*.ts`, `hostThrottle.ts`, `robots.ts`) serves Jobs and Events; Jobs keeps extraction in `jobs/collectors/http.ts`.
- Public pages go through `lib/publicPages.ts` (descriptors, canonical origin, sitemap, metadata). `app/sitemap.ts` composes them; `lib/jsonLd.ts` shares the origin.
- MCP routes share `lib/http/mcp.ts` and `composition/publicDataMcpRoute.ts`. The protected `/network-mcp` fails closed.

## Reading sources

- One zod contract per record type. Every reader (feed, API, JSON-LD, page, model) must produce records that pass it; downstream code cannot tell which produced one.
- Code proposes candidate spans; Jev (TypeSafe's decision model) picks among them and never writes or quotes (`services/propose.ts`, `services/jev.ts`). Confidence gates live in one reviewed place, `jobs/decisionGates.ts`.
- Code owns facts. A value from a model is kept only if its quote is in the page text (`services/groundedExtraction.ts`).
- No OpenAI dependency, ever. Failure of Jev falls back to deterministic code, never to a guess.
- Typed reading of a plain-language request (`queries/requestReading.ts`, `services/claude.ts`) and shared judgment (`queries/searchJudgment.ts`, `lib/jevContract.ts`) only fill typed fields; callers validate and never take facts from the model.

## Slack and WNY Pulse

- `events/wnyPulse/read.mjs` is the Events-owned anonymous reader for approved Pulse listings. It reads only selected public fields, fails closed when the source's interface changes, and knows nothing of Slack. Redistribution terms are a prerequisite for wider rollout.
- `distribution/slack/` is an application over Events, Jobs and opportunity search. Flow: admission (`bot.mjs`, `access.mjs`, switches in a local `access.json`, pilot-only by default) then journal (`journal.mjs`, claimed before acknowledging, structured filters only, never message text) then meaning (`interpreter.mjs`) then search (`answers.mjs`) then reply (`presentation.mjs`).
- Meaning: feedback, help and direct answers are decided locally; everything else is read by a model into typed filters, with local parsers as fallback when the reader is off, capped or failing. Code keeps the rules: date windows, counts, pay labels and refusals.
- Scheduled posts are drafts a person approves. Ops and commands: [operations](operations.md).

## Privacy and deletion

- Public outputs and asks need separate owner approval. Public reads re-check source publication and fingerprints; a source that turns private or changes suppresses the projection until reviewed. No CDN may cache private records.
- An ask response is private to its sender and to every owner and co-owner of the Project (`projectExchanges`). Account identifiers are not in response DTOs. Withdrawing clears the stored message and name, keeping only that it happened.
- Account deletion (`builders/deletion.ts`, `builders/deletionWorkflow.ts`) removes a response when its sender or the Project's storage owner deletes their account, plus interests, waitlist entry, engagements and the builder root recursively. A deleting account blocks new writes and public projections immediately.
- The authenticated build export (`/api/building/export`, `building/privacy.ts`) is sectioned and cursor-paginated and returns only owned records or private responses the requester sent or received. A page is never presented as a complete export while a continuation remains.
- These are application contracts: copies already viewed, printed or emailed cannot be recalled.

## Built, gated off

| Feature                                                                    | Gate                                                                                                                                                  | Code                                                                            |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Intelligence: mixed search and private watches                             | `BUFFALO_INTELLIGENCE_ENABLED=1`; model ranking `BUFFALO_JEV_MCP_RANKING_ENABLED`                                                                     | `intelligence/` (`policy.ts`), `/chat`, `/admin/intelligence`                   |
| Notices email                                                              | `RECORD_NOTICES=1`                                                                                                                                    | `notices/`                                                                      |
| Other outbound email                                                       | [send switches](operations.md#send-switches)                                                                                                          |                                                                                 |
| Public records refresh                                                     | `PUBLIC_RECORDS_REFRESH=1`                                                                                                                            | `publicRecords/refresh.ts`                                                      |
| Profiles and `/app`                                                        | `PUBLIC_PROFILES_OPEN`, `PROFILES_BETA_EMAILS`, `PROFILES_BETA_OPEN`, `PROFILES_BETA_CODES` (room codes, read by `waitlist/store.ts`)                 | `domain/profilesBeta.ts`                                                        |
| Project model                                                              | builder ids in `PROJECT_MODEL_BUILDER_IDS`                                                                                                            | `projectModel/`                                                                 |
| Project record                                                             | every signed-in builder while `PROJECT_RECORD_OPEN=true`, else ids in `PROJECT_RECORD_BUILDER_IDS`; builder MCP tools need `BUFFALO_PROJECT_RECORD=1` | `projectRecord/`, `/api/projects`, `/api/agent-keys`                            |
| Frozen: Exhibit, Weekly output, Ship log, Vouch, Brief/Delivery/Acceptance | no new work; off the public site                                                                                                                      | `exhibits/`, `weeklyProduction/`, `shipped/`, `vouches/`, `projectEngagements/` |
| Retired: Opportunity-to-Action                                             | retired 11/29; code still serves `/start` and `/admin/actions` until removed                                                                          | `opportunityActions/`                                                           |

## Coordinate before changing

- `packages/schema/src/index.ts`
- The public MCP factory ([mcp](mcp.md))
- `firestore.rules` and `firestore.indexes.json`
- Navigation (`components/public/publicNavigation.ts`)
- Dependency locks
- `scripts/refresh-data.sh`, `scripts/schedule-crons.sh` and `apphosting.yaml`
- Gate environment variables in the table above
