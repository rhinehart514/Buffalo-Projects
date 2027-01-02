# Architecture

Who owns what in `apps/web/src`, and the rules that keep data true, private and safe. What people see and word meanings: [product](product.md). UI rules: [DESIGN.md](../DESIGN.md). Release, refresh runners and audits: [operations](operations.md). Agent endpoints and tools: [mcp](mcp.md). Find the owner here before creating a file; if nothing fits, add its line, and the folder to its layer list in `scripts/check-architecture-boundaries.mjs`, in the same change.

Paths are under `apps/web/src` unless they start with `apps/`, `packages/` or `scripts/`.

## Harm comes first

Interrupt other work for exposed private data, lost records, ignored opt-outs, unsupported published facts or an outage of a core path. Contain the harm and verify recovery. Everything else follows what was asked for: no area outranks another, and no [bet](product.md#bets) ranks work.

## Domains

Four product areas own the work people come here to do. Six [shared responsibilities](#shared-responsibilities) support them.

### Builders

Keep a private project current and share it by choice. Check weekly evidence updates and share links opened by someone other than the owner.

- **Builders**: owns `builders/`, `account/` (deletion, and what a person's own agent reads), `domain/` (builder contract, privacy, status, URL safety, `authUser.ts`). Rules: Name, handle, picture, one line, account lifecycle and deletion. `account/deletionPreview.ts` counts what deleting would remove, by the same rules. `account/personRead.ts` and `GET /api/agents/person` are what a person's own agent reads about them: an allowlist, for the person or a key that reads all their projects, never public.
- **Profile**: owns `profile/`, `profile/projects/`, `profile/public/`. Rules: Composes, stores nothing. `profile/projects/` is Your projects at `/projects`; `profile/public/` is what a share link shows at `/s/[token]`. `stores/ownerReads.ts` is the one in-browser cache the signed-in pages and the top bar share; no screen makes a read of its own.
- **Record**: owns `record/`. Rules: Freshness and since-visit for what a page shows; stores nothing.
- **Builder MCP record tools**: owns `apps/mcp`, `/api/agent/mcp`, `projectRecord/`, `/api/projects`, `/api/agent-keys`, `/api/agents`, `/agents` (`profile/agents/`). Rules: See [Project record](#project-record).
- **Sources**: owns `projectRecord/connectors/` (Stripe, Plausible and Square readers, `seal.ts`, `connect.ts`, `squareSignIn.ts`), `projectRecord/sourceSecretStore.ts`, `/api/projects/:id/connections`, `profile/sources/` (`coverage.ts` says which source fills each column). Rules: Sources read with a read-only key a person or their agent brings. The key is sealed, opened only by the reader, never returned past its last four characters, and deleted with its source, its project and the person who brought it. What a source says is written by its own adapter. A number an agent reports for a source we read is never charted; one reported on a source no reader has read counts only in the project's private readings, marked `reported` (`projectRecord/readings.ts`).
- **Teams**: owns `teams/` (`store.ts`, `tableStore.ts`, `formula.ts`, `table.ts`, `access.ts`, `TeamPanel.tsx`), `/api/teams`, `projectRecord/teamLinksStore.ts`, `packages/schema/src/team.ts`. Rules: A few people running Projects together, or speaking for an Organization. See [Teams](#teams-interest).
- **Email door**: owns `emailDoor/`. Rules: The only way in: one email. Each kind of intent is finished by its own domain and listed once, in `composition/emailDoor.ts`.

### Discovery

Find and save a local opportunity. Check searches with no results against source coverage before changing search.

- **Jobs**: owns `jobs/` (`sourceDefinitions.json`, `collectorAdapters.ts`, `refreshJobs.ts`, `publicRead.ts`), `jobs/finder/` (a filed employer's name to a candidate source, `pnpm jobs:find`; `gate.ts` judges it before it goes live), `jobs/frame/` (every employer from open lists, linked, visited and estimated; its public counts are `reports/employerFrame.ts` and `reports/coverageByPlace.ts`), `triage/jobRepair.ts` (a broken source), `jobs/secondLook.ts` (a held drop), `queries/jobCollections.ts`. Rules: Source-backed openings. Pay only if the employer posted it. Opt-outs in `jobs/employerOptOuts.ts`.
- **Events**: owns `events/` (`sourceAdapters.ts`, `readContext.ts`, `refreshEvents.ts`, `occurrence.ts`). Rules: One engine, one search path. Reviewed records with explicit occurrences.
- **Funding**: owns `funding/` (`catalog.json`, `fit.ts`, `naturalAnswers.ts`, `projectPacket.ts`, `sourceCheck.ts`, `mcp.ts`), `/funding`, `projectRecord/funding.ts`, `/api/projects/:id/funding`, `apps/web/scripts/check-funding-sources.ts`. Rules: Reviewed programs for founders; every fact and eligibility rule is a verbatim quote from the organizer's page, re-read by `pnpm --filter @buffalo/web funding:check`. How much a program gives is read from its award quote (`funding/amount.ts`); one that states no amount is listed apart, never as a match. Fit answers stay in the browser and the page address; a Project's packet reads its confirmed company facts, private to its people and their agents; nothing applies for anyone.
- **Federal money**: owns `funding/federal/`, the federal section of `/funding`. Rules: See [Federal money](#federal-money).
- **Places to sell**: owns `selling/` (`catalog.json`, `contracts.ts`, `search.ts`, `sourceCheck.ts`, `mcp.ts`), `/places-to-sell`, `/api/places-to-sell`, `apps/web/scripts/check-selling-sources.ts`. Rules: Reviewed markets, shops, shared kitchens and studios for makers; every fact is a verbatim quote from the place's own page, re-read by `pnpm --filter @buffalo/web selling:check`, or what the place told us on a day we name, which stops counting after 45 days or when its window closes. Words about a past season never count as today's answer; a page that doesn't say shows as "Ask them" with its published phone or address. No personal names or contacts.
- **Training**: owns `training/` (`catalog.json`, `contracts.ts`, `capability.ts`), `/jobs/apprenticeships`, the Where to train part of each role page, `apps/web/scripts/check-training-sources.ts`. Rules: Classes, paid training and apprenticeships here; every line is a verbatim quote from the provider's own page or the state's apprenticeship notice, re-read by `pnpm --filter @buffalo/web training:check`, which also names an apprenticeship whose last notice has closed. An application window's dates must be in its quotes. What a page doesn't say is left out. No personal names or contacts, and nothing ranks one provider over another.
- **Listings**: owns `listings/`. Rules: One job, event or funding program read by its page's address; what a project adds and what a person saves both go through it.
- **Plain words**: owns `intent/`. Rules: One reader for what somebody typed or an agent passed on. Fixed rules, no model: what they want, the filters, the words it couldn't use, and an answer that says when nothing matches before it offers what is close. The new app's box, `find_what_matters` and the `understand_request` capability all use it. `intent/requests.test.ts` scores it over the requests in `intent/__fixtures__`; add a phrasing there before fixing one.
- **Search**: owns `search/` (the items the site and agents search, the plain-words engine, `search/jobs/`). Rules: Reads `queries/` projections. The Map, alerts, saved searches and MCP all call it, so they agree.
- **Public composition**: owns `composition/`, `queries/` (job collections, facets, public counts, search judgment), `map/` (the Map screen), `adapters/outboundClicks.ts` (the `/go/` count), `apps/web/app/mcp`. Rules: Read projections, never a canonical store.
- **Places**: owns `places/` (WNY towns, what counts as here, `placeResolver.ts`), `apps/web/public/places/`, `apps/web/scripts/fit-images.ts`. Rules: One licensed photo per town, credit always shown. After adding a photo, or a logo in `apps/web/public/jobs/sources/`, run `pnpm --filter @buffalo/web images:fit`.
- **Next steps**: owns `next-steps/`, `/api/builder/next-steps`. Rules: Jobs, events and funding a signed-in person saved, with the public facts copied at save time and the few it compares against later (`next-steps/changedSinceSaved.ts`), so Saved says what changed. Older saves remembered none and say nothing.
- **Saved**: owns `saved/`, `week/`, `/saved`, `/api/saved`, `/api/week`. Rules: See [Saved](#saved). Signed out, what this device kept.
- **Openings**: owns `openings/` (`contracts.ts`, `defineKind.ts`, `registry.ts`, one file a kind in `openings/kinds/`). Rules: Everything open here answers the same questions: what it is, who says so, what can change, who it could matter to, what to do about it. Matching, saving, alerts and plans read those answers, never the kind. A new kind is one name in `OPENING_KINDS` and one file in `openings/kinds/`. A page that doesn't say is "ask", never "no". A source that couldn't be read goes in `unanswered`, so a save from it is never called gone. `openings/bids/` reads the open bids each county page lists, and a page whose layout moved fails rather than reading as empty; `openings/steps/` holds each office's rules as verbatim quotes, re-read by `pnpm --filter @buffalo/web steps:check`.
- **Home**: owns `/` (`apps/web/app/(map)/(home)/`), `whole/`, `/api/whole/*`. Rules: `/` prints the question and what is open now on the server. An answer opens the working screens in its place at `/?on=…`, with no reload; their code and data load only then. The files they look things up in (`whole/appData.ts`) stay on the server and are asked for by name, so no page carries them. The screens read what the public pages read (`intent/readRows.ts`), and its rows are never filtered or reordered on the way. What a person is making is their real project; taking it off the list hides it and never deletes it. What else they typed is private, in one document under their own, and an older window never overwrites a newer one. It puts their words beside a page's own words and never says they qualify.
- **First sale plan**: owns `plan/`, `/sell`, `/api/first-sale`, `profile/projects/keepPlan.ts`. Rules: What has to happen before a first sale, worked out on each read from quoted rules and the person's own answers. It counts days only from times an office states, and never says someone meets a rule. A step only some people need stays out of the date. `plan/planFor.ts` is the one place it is worked out, for a project and for `/sell`. With no account the answers stay on the person's device and the route keeps nothing; a note is never sent. `plan/mayChase.ts` decides from the office's quoted words whether the plan may suggest asking where a late one stands; unclear wording means no.
- **What fits a project**: owns `scout/`, `/api/projects/:id/scout`, `/api/teams/:id/results`, `profile/projects/ProjectScout.tsx`, `publicRecords/purchases.ts`. Rules: See [What fits a project](#what-fits-a-project).
- **Exchanges**: owns `exchanges/`. Rules: Job Questions, their pools and their `/x/[token]` links. Stored shares and ask responses are kept, closed, and read by nothing but deletion.
- **Alerts**: owns `alerts/`, `searchNotifications/`, `services/mailer.ts`. Rules: Saved searches and the daily digest.
- **Interest**: owns `interest/`. Rules: One person's "tell me", expires in 90 days.
- **Notices**: owns `notices/`, `/api/cron/record-notices`. Rules: One message per person: record signals plus job-question answers.
- **Citation kit**: owns `citations/`. Rules: One occupation as a pasteable paragraph, and posted pay by role (`payByRole.ts`), for the page and for agents.

### Organization claims and corrections

Let an organization claim and correct its record. Check how long the oldest unresolved claim or correction has waited.

- **Organizations**: owns `organizations/`, `organizationRecord/` (what an Organization says: its record, Offerings, Adjustments and answers), `publicData/`, `packages/schema/src/organization.ts`. Rules: Pages from job and event sources, plus claims, Offerings, Adjustments, reply links and a team. A job posted at `/employers` (`organizations/employerPost.ts`) waits on its claim and publishes when it is approved; `organizations/pastedPosting.ts` reads pasted words or a link and stores nothing.
- **Marks**: owns `organizations/marks.ts`, `organizations/markPicker.ts`, `apps/web/scripts/fetch-organization-marks.ts`, `apps/web/public/marks/`. Rules: A logo from the organization's own homepage, fetched by hand; never an opted-out employer's.

### Community

Help people take part on Tuesday nights. Check the calendar and sign-up path before each night. A response does not prove attendance.

- **Tuesday nights**: owns `incubator/`. Rules: The schedule (`weeklyNight.ts`), calendar feed and interest sign-ups.
- **Presence**: owns `presence/`, `/api/presence`. Rules: Who is going to a Tuesday night or an Event, and the project they bring. Counted in public, never named.

## Shared responsibilities

### Data

Keep published facts traceable. Check source failures, held drops and the age of the last successful refresh in [operations](operations.md#refresh).

- **Change history**: owns `changes/`, `reports/`. Rules: First-seen ledger, frozen monthly editions, accuracy audits. What each domain counts as a change is its own (`jobs/history/`, `events/eventChanges.ts`).
- **Public records**: owns `publicRecords/`: the refreshed snapshot of filings, and live lookups of the city's and the state's own records (`publicRecords/city/`, `publicRecords/arts.ts`). Rules: Facts and dates, never advice; no private person is read, named or searchable.
- **Data triage**: owns `triage/`, `pnpm --filter @buffalo/web data:triage`. Rules: Names the cause of a failed source read for the daily refresh; read-only.

### Agents and API

Keep the same facts and permissions across the web, API, CLI, embeds and [MCP](mcp.md). Check protocol tests against the domain read. The domain owns what a tool can say or change.

- **Agent reads**: owns `organizations/mcp.ts` (the one-Organization resource), `search/publicMcp.ts`, `adapters/mcp/`, `apps/web/app/mcp`. Rules: One public MCP at `/mcp`; its tools are listed in `adapters/mcp/publicTools.json`, and [mcp](mcp.md) describes them. Every public tool is a capability in its domain's `capability.ts` (next row) except `find_what_matters` and `show_buffalo_opportunities`, which are still registered by hand. The Your projects card is `adapters/mcp/projectsApp.ts`.
- **Capabilities**: owns `kernel/`, `capabilities/`, `/developers/[name]`, `/api/capabilities`. Rules: One thing Buffalo Projects can do is written once, beside the domain that knows it (such as `funding/capability.ts`), and a page, the API, `/mcp` and any other capability all use that one ([how to make one](capabilities.md)). The kernel decides who may use it, what it may do and what needs a person's yes, for every way in. It names no capability and no screen.
- **Surfaces and embeds**: owns `surfaces/`, `embeds/`, `/embed`. Rules: Compiled read surfaces over published Jobs, Events and Organizations, and three widgets any site may frame (`/embed/funding`, `/embed/events`, `/embed/jobs?org=`), which show only what a public page already does.
- **Contracts**: owns `packages/schema`, `packages/project-client`. Rules: Wire contracts shared by web, CLI and MCP.

### Growth

See where people arrive and where searches fail. Use those signals to investigate a product outcome. The daily census cannot establish weekly retention.

- **Visitor census**: owns `census/`, `/api/census`, `pnpm --filter @buffalo/web census`. Rules: Every human page view, counted with no cookie: a daily total per section and referring site, one visitor per connection per day. GA4 (`services/analyticsService.ts`, events fixed by `services/trackingPlan.ts`) is the consent-gated sample beside it.
- **Search demand**: owns `demand/`, `/api/admin/search-demand`, `/api/search-miss`, `/api/search-gaps` and `list_search_gaps` (both gated off). Rules: What people and their agents searched for and how much came back. Map searches keep a typed reading. Every public search (Jobs, Events, Funding, Organizations, the Map, `/mcp`) adds one to a daily count by kind and by site or agent (`searchMissDays`); one that found two or fewer also names topics on a fixed list (`terms.ts`), never words. A count is of searches, never people. Recorded before the response within a 1.5 s budget (work left for `after()` never finishes on App Hosting), never fails a search.
- **Releases**: owns `releases/` (`releases/whatsNew/`: What's new, `/changelog`; `releases/feedback/`: `/api/feedback`), `/releases/feed.xml`, the MCP resource releases. Rules: A dated list in code; a release is added the day it is live, so the page never lists unbuilt work.

### Business

Keep offers, pricing evidence and partner discussions in Tract. Check for an explicit commitment before treating interest as demand. [Discovery stays free](product.md#hard-limits).

### Platform

Keep shared components and delivery reliable. Check deploy lag and missed runs against the [release and refresh alarms](operations.md#release).

- **Web UI**: owns `components/ui/`, `components/patterns/`, `components/public/`, `shell/` (the public and signed-in frame: nav, search box, footer), `components/common/`, `components/auth/`, `components/composition/`, `components/motion/`, `components/status/`, `tokens/`, `styles/`, `cosmos/`. Rules: Rules in the `design-system` skill and [DESIGN.md](../DESIGN.md), index in `components/INDEX.md`. Patterns import only `components/`, `icons/`, `lib/`, `styles/`, `tokens/` and `utils/`, never a domain folder.
- **Infrastructure**: owns `lib/`, `services/`, `utils/`, `stores/`, `types/`, `fonts/`, `icons/`, `time/`, `middleware/` (tests for `apps/web/proxy.ts`), `test/` (fixtures), `data/` (bundled snapshots; production reads Cloud Storage). Rules: Shared plumbing with no domain of its own. Not a junk drawer: domain logic belongs to its domain.
- **Operations**: owns `ops/`. Rules: Refresh runner (the Mac, or the Cloud Run job in the root folder deploy/refresh), lease, shadow comparison, freshness and deploy-lag checks.

### Trust and operations

Review submissions and handle reports. Check the oldest pending item in the [Inbox](operations.md#inbox). Each domain enforces its own consent, deletion and opt-out rules.

- **Inbox**: owns `inbox/`. Rules: Forwarded newsletters, person-hosted events and public pages shared by a person's agent (`share_find`, gated off) into one review queue. A shared page keeps only quotes from it, and who shared it is never stored.

## Domain rules

### Jobs and Events

- What a posting states is read by code, never a model: `jobs/postingStatements.ts` keeps each fact with its quote and drops any whose quote is not in the published text. A field publishes only above 95% held-out precision (`jobs/evalFloors.ts`).
- A failed source request is not evidence a job closed. A source that suddenly drops is held for a person to review.
- What an Organization says is applied at read time, never copied into a source snapshot: `jobs/organizationRecord.ts` and `events/organizationRecord.ts` read through `organizationRecord/said.ts`. Its published job and event Offerings join as `organization-posted`; its Adjustments close, correct or annotate a source's record.
- A new public view reaches MCP, the API, the sitemap and JSON-LD in the same change and respects employer opt-outs. Report coverage or like-for-like sources, never a raw count read as hiring.
- A job pasted at `/employers` needs pay, or the employer's word that fewer than four people work there. Each field is filled only from the posting's own words.
- Event feeds are never edited. Readers capture one snapshot per operation (`readEventContext`, `jobs/publicRead.ts`).

### Organizations

- An Organization speaks through one Team; a Team speaks for at most one Organization. Team membership issues a `steward` grant signed `team:{teamId}`; leaving revokes only that grant. Grants are the only authority over the record, never membership.
- The record is edited where it is read: the public page stays cached and identical for everyone, and a signed-in grant holder's browser asks `GET /api/organizations/[idOrSlug]/team` for controls.
- A claim from a verified email on the website domain of an Organization based in WNY is granted at once (`LOCAL_HOMEPAGES` and `LOCAL_HOMEPAGE_BY_NAME` in `organizations/marks.ts`). Chains, organizations based elsewhere, schools, governments and any other address are reviewed by hand.
- One answer per role, stored on its Adjustment and read only through `organizations/roleAnswers.ts`. A correction never closes a role; only an answer does.
- Reply links (`/ask/[token]`) are keyed by the token's SHA-256. Nothing is public until the employer presses Publish; answers show for 30 days. Answering is the claim.
- Whether a posted job is still open is worked out on each read, never stored (`organizationRecord/postedJobs.ts`), from when it was published, when we last asked (`askedAt`) and the latest answer. Filled takes it down at once, with the source copy it replaced. No answer takes it down a week after we ask, and any later answer puts it back. A job read from an employer's own site follows that site. A job nobody was asked about never comes down.
- `/api/cron/employer-questions` (`organizations/monthlyQuestion.ts`) asks each kept Organization at most once every 30 days, sharing one count (`organizations/employerEmailStore.ts`) with the first-ask email. "Stop these emails" (`/api/ask/[token]/stop`) ends both.
- A person on the team can let one of their agent keys post, change and close the Organization's posted jobs (`organizations/agentPosting.ts`; switches in `agentPosting`, the change log in `agentChanges` and repeated answers in `agentSyncs` under the Organization; server only). Off until the person turns it on, and until `AGENT_JOB_POSTING_OPEN=1`. The person's grant, their place on the team and the key are read inside every write (`teams/agentPostingHolder.ts`), so an agent never gives itself this and loses it at once. Each change keeps what was there, for the team's Undo. A switch is tied to the grant and team place it was turned on under, so restored access starts off. Deletion finds an account's Organizations through `agentPostingPeople` as well as its grants. Account deletion removes the person's switches and stored answers and takes their id and agent's name off the change log.
- A signed-in person can host an event; it goes through the Inbox as a `person` message and publishes only when an admin approves it, as "Hosted by <name>". Their uid never reaches the record.

### Record, Profile

- A builder's page (`/b/[handle]`) is the owner's own and answers 404 to anyone else. No number ranks people.
- Freshness is one of four words by age (`record/freshness.ts`): live within a week, recent within a month, aging within three months, then stale. It is never hidden for being old. Since-visit state lives only in that browser's localStorage.
- Nothing on `/projects` is public. Layout is [DESIGN.md](../DESIGN.md).

### Project, Stage

- One Project, one place: a Project is its record in `projectRecord/`.
- A Stage is proven, never typed. The record folds it from evidence (`projectRecord/core.ts`); the no-account check computes it with `projectRecord/check/productState.ts`, which is pure. Revenue and user Results are listed in `projectRecord/check/productStateKeys.ts`.
- Quiet is a modifier: no movement in 14 days (`core.ts`, `QUIET_DAYS` in `measures.ts`); the no-account check uses 30. A site check running is not movement.
- Checking an address with no account (`projectRecord/check/addressCheck.ts`, MCP `check_project_address`) runs the same `productState` on what the address shows now and stores nothing. It reaches Live at most; Used and Paid need the owner's record. Each line names its source and states a fact, never advice. A pasted address is read only over http(s) on a public hostname; every redirect hop and every resolved address is checked, and a private, loopback or link-local address is refused before anything is sent.
- A reading with no account (`projectRecord/read/preview.ts`, `GET /api/projects/preview?repo=owner/name`, 60 an hour per IP) reads one public repository's twelve weeks with the same `readingsFrom` and `stageFrom` a kept project uses, and stores nothing.
- `projectRecord/check/picture.ts` holds the fetch `projectRecord/read/github.ts` uses for an address somebody else wrote; it refuses any address that is not public https, on every redirect hop.
- `/projects?bring=owner/name,…` takes at most six repositories (`projectRecord/repoName.ts`) and opens `profile/projects/Onboarding.tsx`. Nothing is kept until the person keeps it.

### Project record

- One Project id, top-level in `projectRecords`, with no storage owner. Every owner may change it; viewers read. Whoever started it is the only one who takes someone else off it or deletes it, and anyone else may leave (`starterOf()` in `core.ts`). When that person leaves or their account goes, the owner on it longest takes that over (`recordStarters`, `projectRecord/starterStore.ts`, written only then, so `createdBy` still answers for the rest). Someone taken off loses it at once, and so do their keys, the source keys they brought and the project link they sent. Someone on its team comes off through the team (`projectRecord/teamPlaceStore.ts`). A project keeps at least one owner; when its last owner's account goes, it turns private and archived instead of disappearing. A project holds 20 people.
- Repos, deploys, sites, devices, stores, businesses, docs and tools are Sources. `recordSourceKeys` holds one normalized key per Source, so one thing belongs to one Project. On a host many people share (Instagram, Facebook, TikTok, Linktree and the rest in `projectRecord/sharedHosts.ts`) the key is the page, however its address or handle is written, and the bare host is refused. A key holds only while its project and source exist (`projectRecord/sourceHolderStore.ts`): one left behind is free to take, and one saved for a whole shared host stands only for the page it was saved for. Deleting a project releases every key that names it, whatever id the key is filed under. A GitHub repo not yet shown to be its person's holds no key; it leaves a note per project instead (`waitingRepoRef` in `projectRecord/store.ts`), so the nightly read still finds its project.
- Everything that happens is an Event. Its id is a hash of the project, the actor and the caller's `clientId`, so a retry never duplicates; the same `clientId` with different content is a conflict. Every Event starts private. Events, the latest of each, Sources and the facts a source showed are written only by `evidenceWriter()` (`projectRecord/evidenceStore.ts`), which replaces the project's mark in the same commit (for facts alone, a second mark that leaves the project's kept state be), so anything kept from them is known to be old; `lint:workspace` and the test database refuse any other write. Signals are written inside the record's own transactions.
- Kinds share storage, not behavior (`EVENT_KIND_RULES`): who may write a kind, whether a newer one supersedes it (`recordLatest`), whether it expires, whether it can ever be published, whether it is retired. A write of a retired kind is refused with the fix in its error; stored ones read as history.
- `authorize()` in `core.ts` is the one rule for private project data, decided by the actor's role and the key's scope: owners change anything, contributors read and record, viewers read. A key never publishes, changes membership or changes a project's status. State, stage, attention and the portfolio are folded from Events (`foldState`) and kept until anything is recorded; public Stage counts only Sources the owner marked as counting publicly.
- An agent key (`recordAgentKeys`, token `bpk_<id>.<secret>`) belongs to a person, carries a label and scopes (`read`, `record`, `sources`, `manage`, and `team` for its person's teams), can be limited to projects, and is revoked alone. It reaches only projects its holder is on, the moment they are on them. What is the person's own rather than one project's (`personRoute()` in `projectRecord/http.ts`, `personWideRefusal()` in `core.ts`) is refused to a key limited to some projects or without the scope; an address that answers across projects keeps to the ones the key reaches instead and is listed with why in `scripts/person-wide-routes.mjs`. `lint:workspace` fails a new one that does neither. Publishing and membership are never scopes. Its record-tool calls (`recordAgentCalls`, server-only, `projectRecord/agentCallStore.ts`) are kept 30 days and deleted with the account.
- Stored `recordLoops`, `recordInbox` and `recordBriefReads` documents are never written. Deleting a project deletes all three. A person who leaves a project, or whose account is deleted, takes their inbox documents and brief reads with them.
- The brief is owners' notes, written only by a person in `changeBrief()`, including the `company` facts. It gates no write and never moves Stage. Every change names the version it was read at, and one read before a newer change is refused.
- A change to a project says what its writer saw: the revision, or the name, line or status it replaces (`updateProject()`). One changed since is refused, and the screen keeps what the person typed beside what stands now (`profile/public/record/Clash.tsx`).
- What `/s/[token]` shows and what the Share panel tells its owner it shows are one read (`profile/public/record/sharedProject.ts`), and no link is made before the owner has been shown it.
- A project's timeline never quotes another project's name, the owners' notes, or a private source: new lines don't hold them, and older ones are read through `readStoredEvent()` (`projectRecord/eventLogStore.ts`), which takes them out.
- Measures are read by `projectRecord/readings.ts` from evidence connected sources wrote (`measures.ts` does the arithmetic; `agentHelp.ts`, `health.ts` and `glance.ts` are pure). They read as facts, never advice: an unconnected measure shows an empty slot, never 0. `checkedAt` is the last source read. What they come to is kept for the Buffalo day beside its state by `projectRecord/readingsCache.ts`, one copy for the project's own people and one for anyone else shown it; the project's mark says when they are old, and six hours is the longest they last. The state a list of projects shows (`projectRecord/foldStore.ts`) is kept under the same mark: only what was recorded is kept, and what time alone changes (quiet, which agents are on it, the activity strip) or the project document says (its status, its people) is worked out in `stateAt` on every read. Every six hours a kept state is checked against the project's newest event, and after a week it is worked out again whatever happened. What your own list shows of a project (`projectRecord/listCard.ts`) is kept with that state, for its own people only; the picture read from its source facts is kept beside the readings. `builders/projectsVisit.ts` holds the last look, one document per person, theirs alone.
- The board and Needs you are computed by pure modules (`projectRecord/board.ts`, `nextStage.ts`, `queue.ts`, `lanes.ts`); `GET /api/queue` serves the same list to agents with the `read` scope.
- An open Projects page asks every 45 seconds whether anything arrived: `projectRecord/newsStore.ts` first asks whether anything was recorded on the whole site (a 0 or 1 from the `recordEvents.recordedAt` collection-group index, never whose), and only then authorizes each project and asks it. A missing index means each project is asked every time.
- A project someone else owns that you are on (`readYourList` in `projectRecord/publicRead.ts`) is read from the project's own members every time, and opens without the owner's controls (settings, sharing, sources, publishing, back burner, delete).
- Reading sources:
  - A linked repository is read by its own reader (`projectRecord/read/`). The first read and the backfill go back twelve weeks (`HISTORY_DAYS`); the nightly `/api/cron/record-read` reads the last 30 days, or from a week before its last whole read. A read stops at 2,500 commits and says so (`commitsCapped`). Only production deployments are read.
  - A repository GitHub doesn't show in public is read as our GitHub App (`projectRecord/read/githubApp.ts`, read-only, a token per read for that one repository, stored nowhere) only when its owner installed the app there and GitHub says the person who attached it can read it; the source then counts for the project's own people only (`keepSourcePrivate`).
  - The same read lists what is open on a repository (`projectRecord/read/githubWork.ts`): issues someone is assigned, pull requests, who each waits on for a review, and where the ones a handoff waits on got to. It reads at most two pages of issues (the newest, then only assigned ones), one of pull requests, the reviews of 20 and 20 waited-on numbers, and says when a list was cut (`capped`). A part GitHub won't show keeps what it last showed, with why (`problem`): a private repository whose owner hasn't allowed Issues or Pull requests is `permission`, and every other read there goes on. It is kept as `work` on the source's facts (`openWork.ts`, `openWorkStore.ts`), logins and titles as GitHub wrote them, replaced by each read, for the project's own people only. Detaching the source, a repository GitHub stops showing, and deleting the project all delete it.
  - Sources read with a key or a sign-in (Stripe, Plausible, Square) are read first, under their own time budget. A failed read keeps the key and says why: failing, needs reconnecting, or not connected.
  - A link to something made outside a repository (channel, feed, package, events page, campaign, shop) is read by `projectRecord/read/public.ts` from that service's own public pages only, after its robots.txt; a service that refuses automated reads is refused at paste. Such a source starts unconfirmed: `projectRecord/read/proof.ts` asks for a short code in its public description and only then locks the address to the project.
- The back burner is status `paused`: an owner moves a project there or back (`setBackBurner()`, `PATCH /api/projects/:id`), never a key. Its sources are not read nightly (`projectRecord/read/refresh.ts`), and its record stays.
- Forking (`projectRecord/lineage.ts`, `POST /api/projects/:id/fork`, an owner only, never a key) carries the line and the owners' kept notes; sources, evidence and members never come along. Deleting either end deletes the `recordLineage` link and the line it left on the other.
- What a project's people added from Buffalo (`recordAdded`, `projectRecord/addedStore.ts`) names no person, every member reads it, owners and contributors change it, and it goes with the project. Projects reads all of them in one `POST /api/projects/added`, each project authorized on its own and left out when it can't be read.
- Its dated photos (`recordPhotos`, `projectRecord/photoStore.ts`; pictures in Storage under `PHOTO_FOLDER`) are what its people say, never evidence. Each names who added it. Every member sees them, owners and contributors add them, and the adder or an owner deletes one. They go with the project and with the adder's account. `photoImage.ts` redraws every picture, so its place and camera details are never stored, and a picture leaves only through `/api/projects/:id/photos/:photoId`: no browser may open the folder (`storage.rules`).
- Its order page and orders (`projectRecord/orderPageStore.ts`, `orderStore.ts`, `orderHttp.ts`; `recordOrderPages`, `recordOrders`; screens in `profile/projects/ProjectOrders.tsx` and `profile/public/orders/`) are what an owner sells and what buyers typed, never evidence, a fact or a figure. An agent changes only the draft; an owner opens it in person, and buyers see exactly the page that was on that screen. Anyone holding its link can order without an account, and a buyer's own link, stored only as a hash, shows, cancels or deletes that one order. Only owners and contributors see who ordered. Money never passes through here and no order is ever called paid. Orders go with the page, the project, the account that opened the page, and 60 days after they end (a Firestore TTL). Off until `ORDER_PAGES_OPEN=1`: every route answers 404 and no tool mentions it.
- Project cards (`projectRecord/cards.ts`, `recordCards`) are an owner's opt-in card with only its own numbers and never a person. Off until `PROJECT_CARDS_OPEN=1`: `/c/[cardId]`, `/api/cards/:id` and `/api/projects/:id/card` answer 404 and nothing is listed. Deleting the project deletes its card.
- A commit whose Co-Authored-By trailer names an AI agent stores which agents, by family, never a person (`commitAgents()`).

#### Handoffs

- A handoff (`recordHandoffs`, one top-level document each) is work handed between people and agents on one project, in the A2A task shape (`A2A_TASK_STATE` in `packages/schema/src/recordHandoff.ts`). Rules are pure in `projectRecord/handoffs.ts`; storage in `handoffStore.ts`. Its id is a hash of the project, who asked and their `clientId`.
- It goes from a person or an agent key to an owner or contributor, or to a key that reaches the project and can record. Only who asked or who it is handed to moves it; each move is kept with who and when.
- A step a person must allow (publishing, sending, applying) is a `consent`: an agent asks with `input-required`, and only a signed-in person behind the handoff approves or declines, on `/h/:id` (`POST /api/handoffs/:id/consent`).
- Every read says whose `turn` it is and the `next` call (`nextFor()`).
- Done-when is pure in `projectRecord/doneWhen.ts` and evaluated inside the source's own write in `recordEvents` (`store.ts`), so only a source reader's events close one. `issue` and `merge` close on the events the GitHub reader writes when an issue closed or a pull request merged since the ask; a pull request closed without merging writes nothing and closes nothing. An issue closed as not planned closes its handoff and says so. Those two kinds never move Stage.
- Waiting on (`projectRecord/waitingOn.ts`, pure) folds a project's open handoffs, pull requests waiting on a review or on their author, and assigned issues into one list grouped by who it waits on, oldest first, never a rank or a score of people. A GitHub login is shown as `@login` and never matched to an account here. `listProjectHandoffs` answers it to the project's people and their keys; `profile/projects/WaitingOn.tsx` draws it over the handoffs. Nothing here writes to GitHub: opening an issue is a prefilled GitHub link a person presses.
- Someone outside the project (`/o/:token`, `/api/handoffs/link/:token`) is a party with only the link's hash and, for a handle that has an account, its uid, which no reader of the project sees.
- A person who leaves a project has its open work handed to another owner (or canceled when there is none) and what they asked for canceled; a revoked key's work goes to the person who held it. Deleting a project deletes its handoffs, what each finished one left with whoever did it (`recordDelivered`), its rules, routes, runs and asks, and what teams wrote about it.
- A next step from a Tuesday check-in is a handoff with `checkIn` (its date, an optional day it's due, and whether it was accepted), made by `createSteps()` (`POST /api/handoffs`), one call for the whole set. The person's own agent reads the notes; we receive only the steps, keep no notes, and store nothing about who was there. Until the person it is for accepts it, a step is a suggestion only they and whoever's agent sent it can read (`shownTo()` in `handoffs.ts`; every reader of a project's handoffs goes through it). They may reword it as they accept. After that it is ordinary open work, and closes on evidence dated after the check-in was sent.
- What a person said last time (`lastCheckIn`, their steps from their newest check-in and any still open from earlier ones) is read back to them and their agents only, on Projects (`profile/projects/LastCheckIn.tsx`) and in `buffalo.handoffs`.
- Handoff rules and standing routes: pure in `projectRecord/handoffRules.ts` and `handoffs.ts`; stored in `handoffRulesStore.ts` (`recordHandoffRules`, `recordHandoffRoutes`, `recordHandoffRuleRuns` for the daily cap). The site-down rule runs inside the site reader's write (`prepareSiteDown`); the waited and quiet rules run nightly after `/api/cron/record-read` (`handoffRulesNightly.ts`). An agent's ask to turn one on is `handoffRulesAsks.ts`, carried out at the person's yes on `/h/:id`. Routes naming a person and rules they turned on go with their account.

### Exchanges

- Questions about a known Organization's job are pooled; the employer sees a count only from five people up, never who asked.
- Buffalo Projects sends nothing itself: every Exchange link is passed on by a person. The other side acts from a link with no account (`/x/[token]`). Projects are shared only by `/s/[token]`.

### Notices

- Notices are the one email a builder gets, sent hourly by `/api/cron/record-notices`: answers to their job questions, plus person signals from the last 25 hours they haven't seen. A per-person cursor (`signalsAfter`) keeps news from going out twice. One message per four hours; a question is never held. Off until `RECORD_NOTICES=1` (see [Built, gated off](#built-gated-off)).

### Teams, Interest

- People join a Team only by an invite they accept (one use, two weeks, `teamInvites` by token hash) or the team's join link, which an owner turns off. No key ever changes who is on a team. Owners and members; a team keeps one owner. A team owner's agent may make a one-use invite (`inviteToTeam` in `teams/asks.ts`); nobody joins without their own yes.
- A project is in one team at most (`recordTeamLinks`, `projectRecord/teamLinksStore.ts`). Only a person who owns it, and is on the team, puts it in; its owner or a team owner takes it out. When whoever started it takes off someone its team keeps on it and isn’t on that team themselves, the project comes out of the team in the same write, with everyone the team had put on it. It stays in only while one of its owners is on the team. While a project is in a team, everyone on the team not already on it is on it as a contributor. `syncTeamAccess` is the one writer, and it changes people through `prepareMembers` (`store.ts`), so open handoffs, keys and grants of someone taken off go as they do for any member. Someone the owners added themselves is never taken off.
- `authorizeTeam()` (`teams/access.ts`) is the one rule: members read the table, write value columns and save views; owners also define columns, change membership and the join link, rename and delete. An agent key reads and writes values only with the `team` scope, and only on the projects it reaches. An agent's ask to put projects in a team, add a column or start a team is a handoff to its person (`teams/asks.ts`); the person's yes on `/h/:id` carries it out as their own act (`carryOutTeamAsk`), a no changes nothing.
- The table (`teams/tableStore.ts`, `table.ts`) reads each project's readings; the Projects board asks for `?fields=names`, its people and project ids alone (`readTeamNames`). Nothing counts or ranks a person. The team panel lists next steps still open, oldest check-in first, accepted ones only. A value column holds what a person or agent wrote, with who wrote it, and is never charted or read by a formula. Formulas read only `TEAM_FORMULA_FIELDS` through `teams/formula.ts`, a parser with a fixed list of fields, operators and functions that evaluates no code.
- Leaving or removal ends a person's and their agents' reading of the table at once. Deleting a team removes its members, ways in, columns and values and returns every project to its owners. A deleted account leaves every team after leaving the record (`departTeams`): a team it alone owned passes to whoever joined first, a team it was alone on goes.
- Interest is written only when the person presses a button, never inferred from views, and expires 90 days after it was last said. Teams see counts, and a name and note only where shared. No contact export.

### Federal money

- Read live from Grants.gov and USAspending (`funding/federal/fetchers.ts`), cached twelve hours (`funding/federal/cachedRead.ts`), and streamed into `/funding` so a cold read never holds the page. A source that fails empties its part and says so; nothing from an earlier read stands in for it. A total outage is never cached.
- A call's WNY track record ranks calls; it never says anyone qualifies. Recipient names are as the federal government publishes them; an opted-out employer's awards are dropped.

### Public records, Alerts

- Public records keep only what the source states, with provenance and a first-seen ledger. Only region and county counts publish, labelled as records, never jobs; no business is named until `PUBLIC_RECORDS_NAMED_OPEN=1`. They publish under their own optional store pointer, never the main snapshot pointer.
- Named filings (`filings.ts`: `/data/filings`, `/api/records/filings`, `search_business_filings`) read that same snapshot and say when each source was read. Off, the page and API answer 404 and the tool is on no list. `/data/jobs`, the sitemap, `/llms.txt` and the server card are built ahead, so the gate is set for the build and the running service both. A business is named only when its name reads as a business's (`businessName.ts`).
- City records (`publicRecords/city/`: `/data/address`, `/api/records/address`, `look_up_city_records`) and arts awards (`arts.ts`: `/funding/arts`, `/api/records/arts`, `search_arts_awards`) are read live, with a timeout, and cached (`cachedRead.ts`). A source that fails says so; nothing from an earlier read stands in for it.
- City records cover the City of Buffalo only. Every license row says "Active", even years past its expiry, so the reader leaves the status out and gives the dates. Columns naming permit applicants and inspectors, and permit descriptions, are never requested. An address that fits several is answered with the candidates.
- The digest also carries matches for live "tell me" interests, once each. Stored subscribers from the retired double opt-in sign-up still work.

### Saved

- `/saved` (`saved/SavedScreen.tsx`) and `GET /api/week` (`week/service.ts`) read one person's week: saved searches run through the Map search ranker over what the first-seen ledger published in the last twelve weeks (`week/matches.ts`, no judge on a read); saved items (`savedOpportunities`) that changed by the same reading Saved shows (`next-steps/changedSinceSaved.ts`), or whose listing is gone; and the person's applications with what the jobs record says now (`week/posting.ts`, from `readPublishedJob` and `jobHistory()`).
- The last look is the weekVisit document under the person, recorded only by `PUT /api/week { action: "look" }`, so an agent's read never moves it.
- What a person wants from Buffalo (`builders/wants.ts`) is one wants document in their private context, written by `PUT /api/week { action: "wants" }`, read with the week or alone at `GET /api/week/wants` (`builders/wantsStore.ts`), and deleted with the account. It never moves Stage and nothing is matched or ranked from it.
- A row marked "not for me" is a weekHidden document under the person, named by a hash of its key; the digest drops it too (`Subscriber.hiddenKeys`). An opened apply link is an applications document named by a hash of the job id, written by `PUT /api/week { action: "opened" }` while signed in (`week/useApplyOpened.ts`); it is written once, and keeps the person's own mark (`heard-back`, `closed`) from `{ action: "mark" }`. Signed out nothing is kept, and `/go/` stays an anonymous count.
- Reads take the person or a key with `read`; every change is the person's own (`personOnly`). Everything lives under the person's builders document, so account deletion removes it with the root.

### What fits a project

Off until `PROJECT_SCOUT_OPEN` names the person, or is `1`. Every route answers 404 and no tool or event mentions it until then.

- A project's people say once what they're making and what to look for (`recordScouts`, one a project, naming nobody). `scout/openings.ts` reads what fits today from the lists every page reads: funding whose stated rules don't rule the project out, places taking new makers, events whose listing has every word of a phrase they gave, and public agencies that reported buying such a thing. It is worked out on each read and never stored, and never says anyone qualifies. When they say which of seven products they sell, it also gives the dated plan to a first sale (`plan/`), which leads the project's page.
- A past purchase is not an open request, and says so. `publicRecords/purchases.json` is what 52 Western New York authorities reported paying, $500 to $50,000, in the newest year read; `pnpm --filter @buffalo/web records:purchases` writes it again. A vendor's name is never kept.
- Who someone asked and what came back (`recordScoutAnswers`) is their own note: only they change it, everyone on the project reads it, and it never moves Stage or a figure. With their own yes, given on the page and never by a key, it counts toward how long others wait, shown only once five different people count.
- A team's owner downloads what its projects asked for and what came back. It names no person.
- An agent is told what is new by MCP Events ([mcp](mcp.md#what-is-new-for-a-person)). `adapters/mcp/eventCalls.ts` keeps where an agent asked to be called (`recordEventCalls`): the address proves itself first, the secret is sealed, a private address or a redirect is refused, the key is checked before every run, and it ends after 7 days unless the agent's app asks again. Calls go out from the hourly `/api/cron/record-notices`, whatever `RECORD_NOTICES` says.
- All of it goes with the project; answers and calls also go with the person.

## How domains depend

- The project record owns Projects, their Sources, Stage and who is on them. Exchanges, Presence, Next steps and job reads keep no copy.
- Exchanges owns every dated two-party move. Notices reads from Exchanges and the record.
- Organizations owns Offerings and Adjustments; Jobs and Events read them. Teams links to an Organization but never writes its record.
- Folders in `apps/web/src` stand in one order: plumbing, domains, then the reads and screens over them (`WEB_LAYERS` in `scripts/check-architecture-boundaries.mjs`). A file imports only its own folder and the ones listed before it, so two folders never need each other. When a folder needs something from one listed after it, move the shared part to an earlier folder or take it from the caller.
- That order, and who may name which collection, is enforced by `scripts/check-architecture-boundaries.mjs`, with policy in `composition/architecturePolicy.json` and `packages/architecture-policy.json`.

How data reaches production: [operations](operations.md#refresh).

## HTTP boundary

- `lib/http/` owns API serialization, body admission, token verification, rate limiting, same-origin and cron-bearer checks, OAuth connections and authenticated browser transport.
- `services/http/pagePerson.ts` decides whose page this is. When somebody else is signed in, in this tab or another, the page goes blank, hands out no token and loads again as theirs, so a screen never clears the last person's things itself. Only browser storage outlives that: file it under the uid, or name it in `LEFT_IN_BROWSER`.
- `builders/{requestAuth,requestIdentity,request}.ts` apply account lifecycle, verified-email sync and credential choice. Domain authorization stays with the domain.
- Shared source acquisition (`lib/http/collection*.ts`, `hostThrottle.ts`, `robots.ts`) serves Jobs and Events; Jobs keeps extraction in `jobs/collectors/http.ts`.
- Public pages go through `lib/publicPages.ts` (descriptors, canonical origin, sitemap, metadata). `apps/web/app/publicPageIndex.ts` composes them; `lib/jsonLd.ts` shares the origin.
- Google is offered only the pages `lib/googlePages.ts` names: `apps/web/app/sitemap.ts` lists those and `proxy.ts` asks Googlebot to leave the rest out. A page goes on that list by hand, when it tells a person something its sources don't.
- MCP routes share `lib/http/mcp.ts`.

## Reading sources

- One zod contract per record type. Every reader (feed, API, JSON-LD, page, model) must produce records that pass it; downstream code cannot tell which produced one.
- Code proposes candidate spans; Jev (TypeSafe's decision model) picks among them and never writes or quotes (`services/propose.ts`, `services/jev.ts`). Confidence gates live in one reviewed place, `jobs/decisionGates.ts`.
- Code owns facts. A value from a model is kept only if its quote is in the page text (`services/groundedExtraction.ts`).
- Openings an employer writes on its own page, with no hosted board: `jobs/collectors/careersPage.ts` (collector `careers-page`). JSON-LD JobPosting wins; otherwise code proposes title lines (`careersPageBlocks.ts`), Jev says which are open jobs (`careersPagePick.ts`). When the page's own layout hides them, `careersPageReader.ts` learns once where titles sit (`titlePlaces` in the source); a page whose layout moved fails and is learned again. The refresh hands collectors the runner and cache as `judge`; without an answer the read is partial, never empty.
- No OpenAI dependency, ever (`scripts/lint-workspace.mjs` refuses one). Failure of Jev falls back to deterministic code, never to a guess.
- Shared judgment (`queries/searchJudgment.ts`, `lib/jevContract.ts`) only fills typed fields; callers validate and never take facts from the model.

## Privacy and deletion

- Public outputs need separate owner approval. Public reads re-check source publication and fingerprints; a source that turns private or changes suppresses the projection until reviewed. No CDN may cache private records.
- Account deletion (`account/deletion.ts`, `account/deletionWorkflow.ts`) removes a stored ask response when its sender or the owner it was sent to deletes their account, plus interests, engagements and the builder root recursively. A deleting account blocks new writes and public projections immediately.
- It also deletes every handoff the account asked for or was handed (after its open work was handed on), and keeps its moves and approvals on anyone else's without it or its words (`forgetHandoffsOf()`, `forgetDeliveredOf()`). A handoff to its handle from outside a project stays the asker's, naming no account.
- It deletes, rather than marks revoked: agent keys (`recordAgentKeys`), share links (`recordShareLinks`), every Organization, Space and Cohort grant and Cohort place it held (`account/networkIdentityDeletion.ts`), and every Organization request it made (`forgetSubject()` in `organizations/claimRequests.ts`; a pending one is withdrawn first). What stays on an Organization for others (change-log entries, invitations and grants the person issued) keeps its id replaced by `deleted-account` or `former-claimant`.
- Before Firebase Auth forgets the address, `deleteEmailRecordsOf()` deletes what was kept by email: Tuesday night sign-ups (`cohortInterest`), old alert subscriptions (`alertEmailSubscriptions`) and sign-in links (`emailDoorRequests`). The deletion log line carries counts only.
- Withdrawing a pending Organization request (`DELETE /api/organizations/[idOrSlug]/claim`, `withdraw()`) deletes it; its id is made from the Organization and the caller's own account, so only the claimant reaches it. A page that existed only because of the request goes with it.
- A sign-in link (`emailDoorRequests`, `emailDoor/store.ts`) lives an hour. Once used, its address and the intent's answers are cleared at once. Expired links are deleted as new ones are made.
- These are application contracts: copies already viewed, printed or emailed cannot be recalled.

## Words in code

None of these appear on a screen. Words people see: [product](product.md#nouns).

- **Record, Statement, Pulse, Freshness**: computed from evidence, stored nowhere. People see dated facts and "checked 3 days ago".
- **Linked project**: read-only evidence from a source, as opposed to the owner's Project.
- **Exchange**: dated two-party moves, each side under its own authority. Frozen beyond job questions; ask Jacob before extending or retiring it.
- **Opening**: a role an employer is trying to fill. **Posting**: a source's record of one or more openings.
- **Employer**: the organization a posting names as hiring, not the owner of the board it is on.
- **Job Source**: a reviewed board read on a schedule. **Source Candidate**: found but not reviewed; nothing from it is published. **Paused Source**: one whose owner's rules disallow automated reading; it returns only when the rules change or the owner says yes.
- **Read**: an employer is read when a Job Source names it. One reached only through a many-employer board is not counted.
- **Employer Filing**: a federal benefit-plan report filed from a WNY address. Its participant count covers the whole plan, so it ranks by size and is never local headcount.
- **Market coverage**: open postings against the openings public labor data implies. **Employer coverage**: the share of organizations with an Employer Filing that are read.

## Built, gated off

| Feature                              | Gate                                         | Code                              |
| ------------------------------------ | -------------------------------------------- | --------------------------------- |
| Notices email                        | `RECORD_NOTICES=1`                           | `notices/`                        |
| Other outbound email                 | [send switches](operations.md#send-switches) |                                   |
| Public records refresh               | `PUBLIC_RECORDS_REFRESH=1`                   | `publicRecords/refresh.ts`        |
| Public records by name               | `PUBLIC_RECORDS_NAMED_OPEN=1`                | `publicRecords/filings.ts`        |
| Project cards                        | `PROJECT_CARDS_OPEN=1`                       | `projectRecord/cards.ts`          |
| Continue with Claude for everyone    | `CLAUDE_SIGNIN_OPEN=1`                       | `lib/claudeDoor.ts`               |
| Order pages                          | `ORDER_PAGES_OPEN=1`                         | `projectRecord/orderPageStore.ts` |
| Agents that keep jobs current        | `AGENT_JOB_POSTING_OPEN=1`                   | `organizations/agentPosting.ts`   |
| What fits a project                  | `PROJECT_SCOUT_OPEN` (`1`, or account ids)   | `scout/`                          |
| A first sale plan with no account    | `FIRST_SALE_OPEN=1`                          | `plan/gate.ts`                    |
| Searches that found nothing, public  | `SEARCH_GAPS_OPEN=1`                         | `demand/publicGaps.ts`            |
| Saved lists from the app, for agents | `WHOLE_APP_OPEN` (`1`, or account ids)       | `whole/gate.ts`                   |
| Pages shared by any agent            | `BUFFALO_FINDS_ENABLED=1`                    | `inbox/config.ts`                 |
| What is new, for a person's agent    | `BUFFALO_AGENT_ALERTS_ENABLED=1`             | `week/newsReader.ts`              |
