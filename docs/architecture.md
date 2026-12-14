# Architecture

Who owns what in `apps/web/src`, and the rules that keep it true. Word meanings and what people see: [product](product.md#nouns). Release, refresh runners and audits: [operations](operations.md). Agent endpoints and tools: [mcp](mcp.md). Find the owner here before creating a file; if nothing fits, add the row, and the folder to its layer list in `scripts/check-architecture-boundaries.mjs`, in the same change.

Paths are under `apps/web/src` unless they start with `apps/`, `packages/` or `scripts/`.

## Domains

| Domain | Owns | Rules |
| --- | --- | --- |
| Jobs | `jobs/` (`sourceDefinitions.json`, `collectorAdapters.ts`, `refreshJobs.ts`, `publicRead.ts`), `queries/jobCollections.ts` | Source-backed openings. Pay only if the employer posted it. Opt-outs in `jobs/employerOptOuts.ts` |
| Events | `events/` (`sourceAdapters.ts`, `readContext.ts`, `refreshEvents.ts`, `occurrence.ts`), `time/`, `adapters/` | One engine, one search path. Reviewed records with explicit occurrences |
| Change history | `changes/`, `reports/` | First-seen ledger, reposts, frozen monthly editions, accuracy audits |
| Organizations | `organizations/`, `publicData/`, `packages/schema/src/organization.ts` | Pages from job and event sources, plus claims, Offerings, Adjustments, reply links, a team. Claims reviewed by hand |
| Tuesday nights | `incubator/` | The schedule (`weeklyNight.ts`), calendar feed and interest sign-ups |
| Presence | `presence/`, `/api/presence` | Who is going to a Tuesday night or an Event, and the project they bring. Public only when the person says so |
| Builders | `builders/`, `domain/builderContract.ts` | Name, handle, picture, one line, account lifecycle and deletion |
| Profile | `profile/`, `profile/projects/`, `profile/public/` | Composes, stores nothing. `profile/projects/` is Your projects at `/projects` and each project's room; `profile/public/` is what a share link shows at `/s/[token]` |
| Record | `record/` | Freshness and since-visit for what a page shows; stores nothing |
| Builder MCP record tools | `apps/mcp`, `/api/agent/mcp`, `projectRecord/`, `/api/projects`, `/api/agent-keys` | See [Project record](#project-record) |
| Exchanges | `exchanges/` | Job Questions, their pools and their `/x/[token]` links. Stored shares and ask responses are kept, closed, and read by nothing but deletion |
| Notices | `notices/`, `/api/cron/record-notices` | One message per person: record signals plus job-question answers |
| Teams | `teams/` | The people who speak for an Organization; membership is one document per person |
| Interest | `interest/` | One person's "tell me", expires in 90 days |
| Email door | `emailDoor/` | The only way in: one email, intents in `emailDoor/intents.ts` |
| Alerts | `alerts/`, `searchNotifications/`, `services/mailer.ts` | Saved searches and the daily digest |
| Search demand | `demand/`, `/api/admin/search-demand` | What people searched for and how many results came back; logged after the response, never blocks a search |
| Next steps | `next-steps/`, `/api/builder/next-steps` | Jobs and Events a signed-in person saved from the Map, with the public facts copied at save time |
| Citation kit | `citations/` | One occupation as a pasteable paragraph |
| Funding | `funding/` (`catalog.json`, `fit.ts`, `naturalAnswers.ts`, `projectPacket.ts`, `sourceCheck.ts`, `mcp.ts`), `/funding`, `projectRecord/funding.ts`, `/api/projects/:id/funding`, `apps/web/scripts/check-funding-sources.ts` | Reviewed programs for founders; every fact and eligibility rule a verbatim quote from the organizer's page, re-read by `pnpm --filter @buffalo/web funding:check`. Fit answers stay in the browser and the page address; a Project's packet reads its confirmed company facts, private to its people and their agents; nothing applies for anyone |
| Federal money | `funding/federal/`, the federal section of `/funding` | Grants.gov open calls joined to USAspending awards in the eight WNY counties, read live and cached twice a day; source figures only, opt-outs hold |
| Places | `places/`, `apps/web/public/places/` | One licensed photo per town, credit always shown; none when the photos are weak |
| Marks | `organizations/marks.ts`, `organizations/markPicker.ts`, `apps/web/scripts/fetch-organization-marks.ts`, `apps/web/public/marks/` | A logo from the organization's own homepage, fetched by hand; never an opted-out employer's |
| Public records | `publicRecords/` | Records that precede listings, counts only |
| Inbox | `inbox/` | Forwarded newsletters and person-hosted events into one review queue |
| Public composition | `composition/`, `map/`, `apps/web/app/mcp` | Read projections, never a canonical store |
| Agent reads | `organizations/mcp.ts`, `adapters/mcp/`, `apps/web/app/mcp` | One public MCP at `/mcp`: jobs, events, funding, reports, organizations and `report_job_issue`. `/api/jobs/mcp` and `/api/events/mcp` answer 308 to it |
| Surfaces and embeds | `surfaces/`, `embeds/`, `/embed` | Compiled read surfaces over published Jobs, Events and Organizations, and the embeddable widgets that render them on other sites |
| Operations | `ops/` | Refresh runner, lease, freshness and deploy-lag checks |
| Data triage | `triage/`, `pnpm --filter @buffalo/web data:triage` | Names the cause of a failed source read for the daily refresh; read-only |
| Web UI | `components/ui/`, `components/patterns/`, `tokens/`, `styles/`, `cosmos/` | Rules in the `design-system` skill, index in `components/INDEX.md` |
| Contracts | `packages/schema`, `packages/project-client` | Wire contracts shared by web, CLI and MCP |
| Infrastructure | `lib/`, `services/`, `utils/`, `stores/`, `types/`, `fonts/`, `icons/`, `middleware/` (tests for `apps/web/proxy.ts`), `test/` (fixtures), `data/` (bundled snapshots; production reads Cloud Storage) | Shared plumbing with no domain of its own. Not a junk drawer: domain logic belongs to its domain |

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
- Reply links (`/ask/[token]`) are keyed by the token's SHA-256. Nothing is public until the employer presses Publish; answers show for 30 days. Answering is the claim: auto-granted only to a verified address on the Organization's own website domain, otherwise reviewed.
- A signed-in person can host an event; it goes through the Inbox as a `person` message and publishes only when an admin approves it, as "Hosted by <name>". Their uid never reaches the record (ADR, 11/18).

### Record, Profile

- A builder's page (`/b/[handle]`) is the owner's own and answers 404 to anyone else. No number ranks people.
- Freshness fades as a check ages (full weight today, floor after 30 days) and is never hidden for being old. Since-visit state lives only in that browser's localStorage.

### Project, Stage

- One Project, one place: a Project is its record in `projectRecord/`.
- A Stage is proven, never typed (ADR, 11/13). The record folds it from evidence (`projectRecord/core.ts`). The no-account check computes it with `projectRecord/check/productState.ts`, which is pure; revenue and user Results are listed in `productStateKeys.ts`.
- Quiet is a modifier: nothing moved in 30 days. A site check running is not movement.
- Checking an address with no account (`projectRecord/check/addressCheck.ts`, an address typed on `/projects`, MCP `check_project_address`) runs the same `productState` on what the address shows right now and stores nothing. It reaches Live at most: Used and Paid need the owner's record. Each line names its source and states a fact, never advice. A pasted address is read only over http(s) on a public hostname; every redirect hop and every name's resolved addresses are checked, and a private, loopback or link-local address is refused before anything is sent.
- Pictures are fetched server-side and served from our origin; `projectRecord/check/picture.ts` refuses any address that is not public https, on every redirect hop.

### Project record

- One Project id, top-level in `projectRecords`, with no storage owner. Every owner is equal; viewers read. A project keeps at least one owner; when its last owner's account goes, it turns private and archived instead of disappearing.
- Repos, deploys, sites, devices, stores, businesses, docs and tools are Sources. `recordSourceKeys` holds one normalized key per Source, so one thing belongs to one Project.
- Everything that happens is an Event. Its id is a hash of the project, the actor and the caller's `clientId`, so a retry never duplicates; the same `clientId` with different content is a conflict. Every Event starts private.
- Kinds share storage, not behavior (`EVENT_KIND_RULES`): who may write a kind, whether a newer one supersedes it (`recordLatest`), whether it expires, whether it can ever be published, and whether it is retired. A write of a retired kind is refused with the fix in its error; stored ones read as history. No event opens work for anyone.
- Stored `recordLoops`, `recordInbox` and `recordBriefReads` documents are never written. Deleting a project deletes all three. A person who leaves a project, or whose account is deleted, takes their inbox documents and brief reads with them; loops they opened stay with the project, as their events do.
- An agent key (`recordAgentKeys`, token `bpk_<id>.<secret>`) belongs to a person, carries a label and scopes (`read`, `record`; a stored `loops` scope grants nothing), can be limited to projects, and is revoked alone. It reaches only projects its holder is on, the moment they are on them. Publishing and membership are never scopes. The old account key still works as one unlabeled agent.
- `authorize()` in `core.ts` is the one rule for private project data, decided by the actor's role and the key's scope: owners change anything, contributors read and record, viewers read, and a key never publishes, changes membership or changes a project's status. State, stage, attention (failing checks, quiet) and the portfolio are folded from Events (`foldState`) and cached until anything newer is recorded (five minutes at most); public Stage counts only Sources the owner marked as counting publicly.
- People read and act on the record in two screens, signed in. `/projects` (`profile/projects/ProjectsHome.tsx`) is Your projects: every project a frame on one ground, the agents that wrote to it beside it, what is open in Buffalo beside them, and the selected project in an inspector. `/b/[handle]/[project]` (`ProjectRoom.tsx`) is one project: the people on it, its sources, what happened, what moves its Stage next, the funding open to it, its company facts and its share link. `/app`, `/app/today` and the old project screens redirect to `/projects`. Nothing on them is public.
- Each project carries a brief (`brief` on the project: lines and a version): owners' notes, written only by a person in `changeBrief()`, including the `company` facts. It gates no write and never moves Stage. Stored boundaries and proposed lines still parse and are never shown; a write keeps storing `boundaries: {}` and moving the version so the previous release reads it. `nextStageOf()` lists the evidence that stands between a project and its next stage.
- Signals are written inside the record's own transactions.
- Trends: each project keeps one line per day (the `trend` documents under `recordState`) written when its state refolds and the day's line moved.
- A linked repository is read by its own reader (`projectRecord/read/`), so every commit, release and deploy it writes is one `sourceStandsBehind` counts. The first read, and the one-time backfill, go back twelve weeks (`HISTORY_DAYS`, the charts' window); the nightly `/api/cron/record-read` reads the last 30 days, or from a week before its last whole read. A read stops at 2,500 commits and says so (`commitsCapped`, a `commitsCapped` fact line). Only production deployments are read; a preview never went live.
- A commit whose Co-Authored-By trailer names an AI agent stores which agents, by family, never a person (`commitAgents()`, `commitDataSchema`). Commits recorded before 12/14 gain it once, in place, when a read sees them again (`addCommitAgents()`); nothing else about a stored event changes. `projectRecord/agentHelp.ts` is the pure weekly share, read at `/api/projects/:id/agent-help` and returned as `agentHelp` by `buffalo.project`.

### Exchanges

- Questions about a known Organization's job are pooled; the employer sees a count only from five people up, never who asked.
- Buffalo Projects sends nothing itself: every Exchange link is passed on by a person. The other side acts from a link with no account (`/x/[token]`). An old share link there says it is no longer active; projects are shared only by `/s/[token]`.

### Notices

- Notices are the one email a builder gets, sent hourly by `/api/cron/record-notices`: answers to their job questions, plus their record's person signals from the last 25 hours they haven't seen (newer than when they last opened that project): someone asking to join a project they own, or joining one they are on. A per-person cursor (`signalsAfter`) keeps any news from going out twice. Notices send nothing unless `RECORD_NOTICES=1` (the maintainer's call: it emails account holders), hold news to one message per four hours, and never hold a question.

### Teams, Interest

- An Organization's team owns no projects. Membership leaves with the account.
- Interest is written only when the person presses a button, never inferred from views, and expires 90 days after it was last said. Teams see counts, and a name and note only where shared. No contact export.

### Federal money

- Read live from Grants.gov and USAspending (`funding/federal/fetchers.ts`), cached twelve hours (`funding/federal/cachedRead.ts`), and streamed into `/funding` below the programs so a cold read never holds the page. A source that fails empties its part and says so; nothing from an earlier read stands in for it. A total outage is never cached.
- A call's WNY track record is what its own Assistance Listings paid WNY recipients in the window, and how much of that went to recipients USAspending classes as small businesses. It ranks calls; it never says anyone qualifies.
- Recipient names are as the federal government publishes them; an opted-out employer's awards are dropped.

### Public records, Alerts

- Public records keep only what the source states, with provenance and a first-seen ledger. Only region and county counts publish, labelled as records, never jobs; no business is named. They publish under their own optional store pointer, never the main snapshot pointer.
- The digest also carries matches for live "tell me" interests, once each. The old double opt-in sign-up is retired; its stored subscribers still work.

## How domains depend

- The project record owns Projects, their Sources, Stage and who is on them. Exchanges, Presence, Next steps and job reads keep no copy.
- Exchanges owns every dated two-party move. Notices reads from Exchanges and the record.
- Organizations owns Offerings and Adjustments; Jobs and Events read them. Teams links to an Organization but never writes its record.
- Which folder may import which, and who may name which collection, is enforced by `scripts/check-architecture-boundaries.mjs`, with policy in `composition/architecturePolicy.json` and `packages/architecture-policy.json`.

How data reaches production: [operations](operations.md#refresh).

## HTTP boundary

- `lib/http/` owns API serialization, body admission, token verification, rate limiting, same-origin and cron-bearer checks, OAuth connections and authenticated browser transport.
- `builders/{requestAuth,requestIdentity,request}.ts` apply account lifecycle, verified-email sync and credential choice. Domain authorization stays with the domain.
- Shared source acquisition (`lib/http/collection*.ts`, `hostThrottle.ts`, `robots.ts`) serves Jobs and Events; Jobs keeps extraction in `jobs/collectors/http.ts`.
- Public pages go through `lib/publicPages.ts` (descriptors, canonical origin, sitemap, metadata). `apps/web/app/sitemap.ts` composes them; `lib/jsonLd.ts` shares the origin.
- MCP routes share `lib/http/mcp.ts`.

## Reading sources

- One zod contract per record type. Every reader (feed, API, JSON-LD, page, model) must produce records that pass it; downstream code cannot tell which produced one.
- Code proposes candidate spans; Jev (TypeSafe's decision model) picks among them and never writes or quotes (`services/propose.ts`, `services/jev.ts`). Confidence gates live in one reviewed place, `jobs/decisionGates.ts`.
- Code owns facts. A value from a model is kept only if its quote is in the page text (`services/groundedExtraction.ts`).
- No OpenAI dependency, ever (`scripts/lint-workspace.mjs` refuses one). Failure of Jev falls back to deterministic code, never to a guess.
- Shared judgment (`queries/searchJudgment.ts`, `lib/jevContract.ts`) only fills typed fields; callers validate and never take facts from the model.

## Privacy and deletion

- Public outputs need separate owner approval. Public reads re-check source publication and fingerprints; a source that turns private or changes suppresses the projection until reviewed. No CDN may cache private records.
- Account deletion (`builders/deletion.ts`, `builders/deletionWorkflow.ts`) removes a stored ask response when its sender or the owner it was sent to deletes their account, plus interests, engagements and the builder root recursively. A deleting account blocks new writes and public projections immediately.
- These are application contracts: copies already viewed, printed or emailed cannot be recalled.

## Built, gated off

| Feature | Gate | Code |
| --- | --- | --- |
| Notices email | `RECORD_NOTICES=1` | `notices/` |
| Other outbound email | [send switches](operations.md#send-switches) |  |
| Public records refresh | `PUBLIC_RECORDS_REFRESH=1` | `publicRecords/refresh.ts` |
| Organization claims | `PROFILES_BETA_EMAILS`, `PROFILES_BETA_OPEN` | `domain/profilesBeta.ts` |
