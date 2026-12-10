# Buffalo Projects MCP

Free, read-only access to the Buffalo and Western New York record: jobs, events and organizations. Nothing about a builder is public (12/8), so there are no builder or project reads; `check_project_address` checks any address. No account. Every result carries its source and check time.

The code registers **21 tools** on `/mcp`. That is a count from the source, not a production reading. A tool isn't live until it's merged, deployed and listed by `tools/list`.

## Endpoints

| Endpoint                                        | Use                                                                              | Auth                                        |
| ----------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------- |
| `https://buffaloprojects.com/mcp`               | Canonical. Organizations, Jobs, reports, Events, funding, address checks, vision | None. Rate-limited, public projections only |
| `/api/jobs/mcp`                                 | Jobs only. Compatible single-domain endpoint                                     | None. Optional org key                      |
| `/api/events/mcp`                               | Events only. Compatible single-domain endpoint                                   | None. Optional org key                      |
| `apps/mcp`, `apps/cli`                          | A builder's own Projects and work, run locally                                   | Local, owner-authorized                     |
| `buffalo-projects-tools` (separate public repo) | Job-application helper with local candidate state                                | Local; not this transport                   |

## Connect

Use a client's remote Streamable HTTP option. Not stdio, not SSE.

```json
{
  "mcpServers": {
    "buffalo-projects": {
      "type": "http",
      "url": "https://buffaloprojects.com/mcp"
    }
  }
}
```

Partners can add an organization key for usage attribution and a managed fair-use limit. It is optional. Keep it out of browser bundles and source control.

```http
Authorization: Bearer bd_live_your_key
```

## Listings

`server.json` at the repository root is the official MCP Registry entry (`io.github.rhinehart514/buffalo-projects`). That name, the version and the description are also what `initialize` returns in `serverInfo` and what `/.well-known/mcp.json` lists, from `PUBLIC_NETWORK_MCP_IDENTITY` in `src/networkMcp/publicServer.ts`; `app/mcp/serverCard.test.ts` fails when they drift. The registry name is GitHub-namespaced, so it stays. The card and the agent pages list the tools from `PUBLIC_MCP_TOOLS` in `app/mcp/serverCard.ts`, which `publicServer.test.ts` checks against `tools/list`. `.github/workflows/mcp-registry.yml` publishes it when it changes on `main`, authenticated by GitHub OIDC. The registry refuses a version it already has, so bump `version` with any change. Directories that copy from the registry (PulseMCP, Glama, GitHub's MCP listing) follow from it.

Every listing points at `/mcp?via=<listing>` (`registry`, `glama`, `mcpso`, `smithery`, `claude`, `chatgpt`), so `pnpm mcp:usage` credits callers to the listing that sent them.

## Transport

- `POST` carries protocol requests. Responses are not cached.
- `GET` and `DELETE` return 405 on `/mcp`. A browser GET is not a health check. The Jobs and Events endpoints answer `GET` with metadata.
- `OPTIONS` returns 204.
- Every MCP endpoint has a per-IP budget, 120 requests a minute by default, checked before any key lookup.

## Tools on `/mcp`

Every tool is read-only, and inputs are strict: unknown arguments are rejected.

### Organizations

| Tool                         | What it does                                                                                                                                                                                                                                                                                                                                                                                                                             | Key args                                                          |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `find_what_matters`          | Plain-language search across jobs and events. Returns the filters it understood, per-criterion checks, at most one clarifying question. Time words ("tonight", "this week", "this weekend", "next week", "this month") become a Buffalo-local date window in `when`; for an events-only request, topic words ("tech", "startups", "music", "free") filter by the same `/events/topic` rules as `search_events` and come back in `topics` | `request`, `kinds`, `clarified`, `limit` (1-12, default 6)        |
| `find_organizations`         | Find Organizations, or browse every one with no `query`                                                                                                                                                                                                                                                                                                                                                                                  | `query` (optional), `limit` (max 50), `cursor`                    |
| `get_organization`           | One Organization with its current Jobs and Events                                                                                                                                                                                                                                                                                                                                                                                        | `idOrSlug`                                                        |
| `list_organization_activity` | Current Jobs and Events tied to an Organization                                                                                                                                                                                                                                                                                                                                                                                          | `organizationId`, `include` (`jobs`, `events`), `limit` (max 100) |

Organization output is contract `2.0.0`: Jobs and Events only. The `buffalo://organizations/{id}` resource template is the one resource template.

### Jobs (`src/jobs/jobsMcpService.ts`)

| Tool               | What it does                                                                                | Key args                                                                                                                                                                                                                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `search_jobs`      | Search active openings, plus `employers`: the ten employers with the most of what matched   | `query`, `location`, `employer`, `opportunityKind`, `sector`, `workMode`, `sourceTier`, `minPay`, `compensationPeriod`, `payDisclosed`, `newSince`, `sort`, `cursor`, `limit` (max 50, default 20), `detail` (`summary` leaves out `facts`; `full`), `coverageDetail` (`full` default; `compact`) |
| `get_job`          | One opening                                                                                 | `id`                                                                                                                                                                                                                                                                                              |
| `list_job_sources` | Sources in the snapshot, a page at a time: health and counts; quality with `detail: "full"` | `detail`, `limit` (max 150, default 50), `cursor`                                                                                                                                                                                                                                                 |
| `report_job_issue` | Report a wrong listing. Jobs endpoint only                                                  | `jobId`, `reason`, `note`                                                                                                                                                                                                                                                                         |

`coverageDetail: "compact"` on `search_jobs` trims what comes after the jobs: `coverage` keeps `checkedAt`, `evidenceStatus` and the healthy, failed and stale source and active, matching and returned posting counts, and each `unreadSources` entry keeps `organization`, `status` and `lastSuccessfulAt` without `reason`. On a 3-job search the failed-read reasons alone were 8.8K characters, more than the jobs. The default `full` is unchanged; `list_job_sources` has every reason.

`search_jobs` has more filters than listed (`seniority`, `skill`, `shift`, `entryLevel`, `noDegreeRequired` and others). The schema in `packages/schema/src/discoverySearch.ts` is the source.

A `limit` above a tool's maximum returns the maximum instead of an error (`cappedLimit` in `packages/schema/src/discoverySearch.ts`); `pagination.limit` reports the one used. List tools keep their default results small enough for clients that cap one tool result (Claude Code at about 25K tokens): per-item detail sits behind `detail: "full"` or the matching get tool.

Text results are compact JSON: every tool puts its whole result in the text block as well as `structuredContent`, for clients that read only text. The public `tools/list` response drops what its schemas say twice (`$schema`, property titles, a date regex beside its `format`, safe-integer bounds) in `app/mcp/leanToolList.ts`; names, types, enums, required fields and descriptions are untouched.

### Reports and pay (`src/adapters/mcp/reportsMcp.ts`, `/mcp` only)

| Tool              | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Key args                                                                                             |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `get_jobs_report` | One edition of a monthly report with the numbers its page shows, its period, sources, page and CSV URLs, and every edition in `editions`. `buffalo-jobs` is `/reports/buffalo-jobs`: openings, employers, sectors, posted pay, listing age, like-for-like change, coverage against BLS estimates, corrections. `tech-hiring` is the WNY tech hiring edition: tech and all postings by employer, occupation, seniority and work mode, opened and closed, advertised pay | `report` (`buffalo-jobs` default, `tech-hiring`), `edition` (`YYYY-MM`, default newest)              |
| `get_pay_by_role` | The `/jobs/pay` table: per role and pay period (hourly or yearly, never mixed), postings and employers, lowest, typical and highest posted pay, as of the newest check                                                                                                                                                                                                                                                                                                 | `role` (title words or SOC code), `period` (`hour`, `year`), `limit` (max 100, default 25), `offset` |

Both read what the pages read: the frozen editions in `src/reports` and `payByRole` over the current openings. They return aggregates and links, never job rows; the CSV stays a link. An unknown month returns `jobs: null` or `techHiring: null` with the list of editions. Tech group medians are withheld below five disclosed postings and rounded to $100, as on the page. Pay by role is employer-posted only and appears at five postings with pay.

### Events (`src/events/mcp.ts`)

| Tool                 | What it does                                                                                                     | Key args                                                                                                                                                                                                |
| -------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `search_events`      | Upcoming events, soonest first; a summary per event unless `detail: "full"`                                      | `topic` (the `/events/topic/{slug}` topics), `query`, `from`, `to`, `host`, `venue` (an `/events/venue/{slug}` slug, URL or the place's name), `type`, `offset`, `limit` (max 50, default 10), `detail` |
| `get_event`          | One event                                                                                                        | `id`                                                                                                                                                                                                    |
| `get_event_history`  | A host's past and upcoming date counts and recurring programs                                                    | `host`                                                                                                                                                                                                  |
| `list_event_sources` | Source runs, a page at a time, and the feeds and pages read; collector and observed counts with `detail: "full"` | `detail`, `limit` (max 200, default 50), `cursor`                                                                                                                                                       |

`venue` groups events the way the venue pages do (`eventVenue` in `src/events/venuePages.ts`), so a known venue's other names find it too; `coverage.venue` echoes the slug it was read as and its page.

### Projects (`src/projectRecord/check/checkMcp.ts`)

| Tool                    | What it does                                                                                                | Key args  |
| ----------------------- | ----------------------------------------------------------------------------------------------------------- | --------- |
| `check_project_address` | Checks any address now, no account: Stage from what it shows, and each line with its source. Stores nothing | `address` |

### Funding (`src/funding/mcp.ts`)

| Tool                  | What it does                                                                                                                                                                                                                                                                                                                     | Key args                                                                                                                                     |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `search_funding`      | Open grants, loans, investment, competitions, accelerators and incubators for WNY founders, soonest first                                                                                                                                                                                                                        | `query`, `kind`, `deadlineBefore`, `noEquity`, `limit` (max 50, default 20). Words no program mentions are dropped and reported in `relaxed` |
| `check_funding_fit`   | Which open programs a company qualifies for by each one's stated rules, open ones first, every rule with its quote. Takes plain answers ("Buffalo", a team of `4`, `18` months, `"$500k"`) or the `/funding` values, and returns them as read in `understood`; an answer it can't read is refused with the values, never guessed | `place`, `age`, `team`, `raised`, `sector`, `mwbeCertified` (all optional), `kind`, `includeNotForYou`, `limit`                              |
| `get_funding_program` | One open program with every fact quoted from its source; null once its deadline passed                                                                                                                                                                                                                                           | `id` (or a `/funding/{id}` URL)                                                                                                              |

Every fact carries the organizer's own words in `quote` and the day it was found there in `checkedAt`. `noEquityStated` is true only when the program's page says it takes no equity.

### Federal money (`src/funding/federal/mcp.ts`)

| Tool                  | What it does                                                                                                                                                  | Key args                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `find_funding_calls`  | Grants.gov calls open or forecast to small businesses, each with what its Assistance Listings paid WNY recipients (USAspending). SBIR/STTR-titled calls first | `query`, `agency`, `wnyRecord` (default `wny-wins`), `status`, `closingBy`, `limit` (max 25) |
| `list_federal_buyers` | Agencies or NAICS industries that paid WNY small businesses through contracts, with SAM.gov open-solicitation links and the largest matching awards           | `by` (`agency` or `industry`), `query`, `limit` (max 25)                                     |

Both read the same twice-daily cached snapshot as the federal section of `/funding` and return a `coverage` block naming which source answered.

### Other

| Tool                          | What it does                                                                                                                                                             | Key args                          |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------- |
| `show_buffalo_opportunities`  | Renders a shortlist card for chosen Job and Event ids                                                                                                                    | `jobs`, `events` (1-10 ids total) |
| `get_buffalo_projects_vision` | What Buffalo Projects is building and the Tuesday nights. On `/mcp` it adds `tryNext`: the calls that answer what people ask most. Also on the Jobs and Events endpoints | none                              |

Intelligence tools register only when `BUFFALO_INTELLIGENCE_ENABLED=1`. They are not in the count.

The Jobs endpoint serves `search_jobs`, `get_job`, `list_job_sources`, `report_job_issue` and the vision tool. The Events endpoint serves the four Events tools and the vision tool.

## Contracts worth knowing

- **`firstSeenAt` vs `postedAt`.** `firstSeenAt` is when Buffalo Projects first indexed the opening. `postedAt` is the source's own date, when it gives one. They differ when a source omits a date or we start reading an employer with older postings.
- **`newSince`.** Filters on `firstSeenAt`, not `postedAt`. Pass the previous search's `coverage.checkedAt` to get only openings added since, with none skipped or repeated.
- **`sort`.** `newest` (default) or `builder-fit`.
- **Pagination.** Jobs use an opaque `cursor`: follow `nextCursor` even when a filtered page is empty. Events use `offset`, and `pagination.nextOffset` is `null` on the last page. `list_job_sources`, `list_event_sources` and `find_organizations` take `cursor` and return `pagination.nextCursor`, `null` on the last page.
- **Event times.** Event results carry `start` and `end` in Buffalo local time as ISO 8601 with the offset (`2026-12-12T18:00:00-05:00`) and `timeZone: "America/New_York"`. `start` is the date alone when the host stated no time; `end` is `null` unless the host stated one. Organization events also carry `startsAt`, an instant: local midnight when no time was stated.
- **Unknown ids return null, not an error.** `get_event` gives `event: null`, `get_job` gives `job: null`, `get_event_history` gives `history: null`.
- **`report_job_issue`.** Stores one report for maintainers. It never changes the listing, isn't idempotent, and shares 20 reports an hour per address with `POST /api/jobs/reports`. Reasons: `closed`, `wrong-pay`, `wrong-location`, `wrong-date`, `not-real`, `other`. `/mcp` doesn't register it.
- **Authority.** The credited employer or organizer is authoritative. These tools never apply, register, contact anyone or rank a candidate. Send non-identifying criteria only.

## Example calls

```json
{
  "name": "search_jobs",
  "arguments": {
    "sector": "manufacturing",
    "newSince": "2026-11-20T00:00:00Z",
    "limit": 20
  }
}
```

```json
{
  "name": "search_events",
  "arguments": { "query": "manufacturing", "from": "2026-12-01", "limit": 10 }
}
```

## Project record tools (builder MCP, beta)

`apps/mcp` registers twenty-six more tools when its environment sets `BUFFALO_PROJECT_RECORD=1`, and the hosted routes answer every signed-in builder while `PROJECT_RECORD_OPEN` is `true` (otherwise only those in `PROJECT_RECORD_BUILDER_IDS`). Use a scoped agent key from `/api/agent-keys` as `BUFFALO_TOKEN`.

### Hosted, for a team

`https://buffaloprojects.com/api/agent/mcp` serves the same tools with no install (`apps/web/app/api/agent/mcp`). It's stateless Streamable HTTP and POST only. Send `Authorization: Bearer <key>` on every request. A missing or bad key gets 401 with a JSON-RPC error and a `WWW-Authenticate` header pointing at sign-in, and nothing is served anonymously.

- An agent key (`bpk_…`, from Add an agent) gets the record tools, acting as that key. It gets 403 while the record isn't open for its owner.
- An account key (`bp_…`, from Sources) gets the account tools, plus the record tools while the record is open.
- Tools that read the server's own disk are never served.
- A new agent is oriented by the server's `instructions` (portfolio, then project, then inbox). `buffalo.portfolio` adds a `next` line: the call to make with the first project's id, or, with no projects, where they come from. Every `projectId` and `loopId` parameter says where to get one, and a 404 names `buffalo.portfolio`.
- Limits: the shared per-IP MCP budget, then 120 messages a minute per key. Tools call the site's own APIs, so every hosted caller shares the record API's per-address budget. Split it when real load proves it.

The hosted route keeps no session, so it carries state in the calls. Every write sends the `briefVersion` that `buffalo.project` returned; a write without it is refused, and one under an older version gets the changed brief back. `buffalo.wait` resumes from the `since` cursor the caller passes back, and each result returns `continueWith`. Without `since` it reports only what happens after the call.

Each teammate makes their own key, so every action is attributed and can be revoked alone.

A person's Next (what they say they'll do next, the `next` event kind) reaches agents in `buffalo.project`'s events and changes. Only a person writes one; `buffalo.record` refuses it from an agent. Taking a program from a project's board is an ordinary task, "Apply to <program>", held by the person who took it. The board itself (each person's week, last done and Next, who holds what, and the funding open by the project's confirmed company facts) is `GET /api/projects/:id/board` and the `board` field of `buffalo.project`; an agent sees everyone by name, never "You".

```bash
claude mcp add --transport http buffalo https://buffaloprojects.com/api/agent/mcp \
  --header "Authorization: Bearer bpk_your_agent_key"
```

Cursor uses `mcpServers.buffalo` with `url` and `headers`. Codex uses `[mcp_servers.buffalo]` with `url` and `http_headers`. The npx server still works for clients that only run local commands: set `BUFFALO_PROJECT_RECORD=1` and pass the key as `BUFFALO_TOKEN`. npm's `latest` tag is behind until the package is published again.

### Sign in instead of pasting a key

Claude.ai, ChatGPT, Claude Code, Cursor and VS Code can connect with just the URL: they find sign-in on their own (MCP authorization, OAuth 2.1 with PKCE), open the browser, and the person says yes on `/oauth/authorize`. Saying yes mints an ordinary agent key labeled "<app> (signed in)" with read, record and loops; it is listed under Agent keys in Settings and switched off there like any other. Only a signed-in person can approve, and an agent key never can.

| Path                                                  | What it is                                                                     |
| ----------------------------------------------------- | ------------------------------------------------------------------------------ |
| `/.well-known/oauth-protected-resource/api/agent/mcp` | RFC 9728 resource metadata (also at `/.well-known/oauth-protected-resource`)   |
| `/.well-known/oauth-authorization-server`             | RFC 8414 metadata: S256 only, public clients, `authorization_code` only        |
| `POST /api/oauth/register`                            | RFC 7591 registration: a name and redirects (https, loopback http, app scheme) |
| `/oauth/authorize`                                    | The consent page; a bad request is explained there, never redirected           |
| `POST /api/oauth/token`                               | Trades a five-minute, one-try code for the key; no refresh token               |

Code: `apps/web/src/projectRecord/oauth.ts` (rules) and `oauthStore.ts` (clients in `recordOAuthClients`, hashed codes in `recordOAuthCodes`).

| Tool                     | What it does                                                                                           |
| ------------------------ | ------------------------------------------------------------------------------------------------------ |
| `buffalo.portfolio`      | Every reachable project with state, open loops and what needs a person                                 |
| `buffalo.project`        | The project's brief first (Markdown and version), then its record; with `since`, what changed after it |
| `buffalo.record`         | Append up to 50 events, idempotent by `clientId`, private and attributed                               |
| `buffalo.loop`           | Claim (a lapsing lease), release or close a loop with evidence                                         |
| `buffalo.attach`         | Attach a source; fails if another project holds it                                                     |
| `buffalo.update`         | Name or line, checked against the project's revision                                                   |
| `buffalo.inbox`          | Open items handed to this agent or its person, across every project                                    |
| `buffalo.hand`           | Hand an open item to a person or one of their agents, or take it back                                  |
| `buffalo.run`            | Run one skill with one runner on all projects, a group or a list                                       |
| `buffalo.runs`           | Recent skill runs and where each stands per project                                                    |
| `buffalo.skills`         | Report this agent's skills (name and one line, never the instructions)                                 |
| `buffalo.propose`        | Propose a line for a brief section; it waits for a person to accept it                                 |
| `buffalo.ask`            | Ask before crossing an Ask-first boundary; check the answer by `loopId`                                |
| `buffalo.wait`           | Block up to 25 seconds until something changes for this agent                                          |
| `buffalo.recipes`        | Fixes that closed the same problem on another of your projects                                         |
| `buffalo.apply_recipe`   | Turn a recipe into a task here; only the fix text crosses                                              |
| `buffalo.watch`          | Rerun a check nightly: the site itself, or the agent's skill                                           |
| `buffalo.unwatch`        | Stop a watch and its nightly run                                                                       |
| `buffalo.pipeline_start` | Pass one piece of work along a chain of hands                                                          |
| `buffalo.pipeline`       | Read a pipeline or a project's list                                                                    |
| `buffalo.fanout`         | Send one skill or question to every project in a target                                                |
| `buffalo.fanout_result`  | The run as one comparison table, summarized on the caller's model                                      |
| `buffalo.what_worked`    | What moved after each ship: before and after, never why                                                |
| `buffalo.board`          | Every project as one board inside the chat (an MCP App)                                                |
| `buffalo.board_project`  | App only: one board row's open work                                                                    |
| `buffalo.funding`        | Open `/funding` programs for the project, or one program's packet                                      |

### The brief and boundaries

Each project has a brief: short lines owners write (agents only propose them), with sections that follow the stage. Its boundaries say what agents may touch: the repo, the site, users and their data, money, messages to people and the public page, each Free, Free with undo, Ask first or Never. The stage sets the defaults and owners override one surface at a time; a paused or archived project lets nothing be touched. `GET /api/projects/:id/brief` answers with the brief, its boundaries, what's left before the next stage and the same text as Markdown (`?format=md`, version in the `x-buffalo-brief` header). The wording comes from `packages/schema/src/recordBriefText.ts`, so the page, MCP and context files read the same rules.

- **Version on every write.** A kept line or boundary change moves the brief's version. Agents send `x-buffalo-brief: <version>` with each write; a write under an older version is refused with 409 until the agent reads the brief again. The MCP tools keep the version this session read per project, send it, and on a refusal return the new brief instead of retrying.
- **Asking.** `buffalo.ask` records a `request` event with `{ surface, preview? }`. It opens an item only a person answers: approved closes it done, declined closes it dropped, and the answer is written as a decision. A request for a Never surface is refused.
- **Shipping with undo.** A `deploy` or `release` may carry `{ surface, undo }`, saying how to take it back.
- **Agents and open work.** An agent may take its own items, items handed to it, and work another agent or a source raised. A person's own work reaches an agent only when someone hands it over. Only a person changes a project's status.

`buffalo setup` does the folder in one command: it links the folder to its project (`--project`, `.buffalo/state.json`, or the project the repo's `origin` is attached to, via `/api/projects/lookup`), writes `.buffalo/context.md`, adds `@.buffalo/context.md` to `CLAUDE.md` and installs the Claude Code hooks. With no project it lists the login's projects with their ids. With an agent key, `buffalo brief` writes the brief to `.buffalo/context.md` (version on its first line, secrets scrubbed). `buffalo work` takes what is handed to the agent, gives the agent the brief with the work, runs it in the repository's checkout (or a fresh folder), sends the brief version with every write, records the result as a check named after the skill (or a note), and closes the item with it. When the agent ends with `ASK: <surface>: <what> <preview link>`, `buffalo work` records a request instead and leaves the item open. `buffalo skills sync` puts the agent's skills on the record.

These are not on the public `/mcp` endpoint.

### Waking on events

Agents don't poll. `buffalo.wait` blocks up to 25 seconds until something changes for this agent: work handed to it, a person's answer to its request, a project's brief changing, a question for a person, work it fixed coming back, a teammate shipping (one `shipped` per write, however many commits), a real check turning red or green again (`check-failed`, `check-fixed`), an active project going 14 days without movement (`quiet`, once per spell) or someone on the project recording an application (`submitted`). No agent hears about its own move, and history moved in by a migration is never news. It returns the news with a cursor; each call in a session continues from the last, so nothing repeats or is skipped. What is already waiting is in `buffalo.inbox`. Clients that keep a session can instead subscribe to `buffalo://inbox` or `buffalo://project/{id}` and get `resources/updated` when news arrives; the stateless hosted route can't, so `buffalo.wait` is the dependable path. The same news is at `GET /api/projects/signals?since=<cursor>&wait=<0-25>` for people and agent keys. Signals are kept 14 days and only for projects the reader can still reach.

`buffalo.ask` with `wait` (seconds) records the request and holds the call open until a person answers, returning `approved`, `declined` or `pending` with the `loopId` to resume. When the client can open links (URL elicitation), its person is offered the project page to answer there as themselves; the answer never passes through the agent, and an agent can never approve its own request.

### Recipes and watches

A recipe is kept whenever a finding or task closes as done with evidence or a note from its closer. `buffalo.recipes` lists recipes that fit open work on your other projects; `buffalo.apply_recipe` turns one into a task carrying only the fix text, never the other project's name or evidence. You must still be on the project the fix came from; when this project has people who aren't, a person applies it, not an agent key. It goes to whoever fixed it only when everyone here is also on that project (or to `to`); applying twice is one task. `buffalo.watch` keeps a check true every night: `site: true` has the record read the project's own linked site (it answers, security headers, directory listing, response time) with plain GETs to public addresses only and a short timeout; `check` reruns the skill of the agent that recorded that check. When a watched check fails after passing, one high-severity "Came back" task opens, handed to whoever fixed it last. HTTP: `GET/POST /api/projects/recipes`, `GET/POST/DELETE /api/projects/:id/watches`, and `GET /api/cron/record-watches` for the scheduler.

### Pipelines

`buffalo.pipeline_start` passes one piece of work along a chain of hands on a project: each hop is a person on the project or one of their agents (so one person's agent can hand to another's), and each promises a result or a passing named check. Each hop gets an ordinary task in its inbox; when it closes done and leaves what it promised, the record hands the next hop a task carrying that result. A hop that closes without it makes the chain wait, and the owners are asked in Your call; only a person moves a waiting chain on or stops it. A dropped hop stops the chain. HTTP: `GET`/`POST /api/projects/:id/pipelines`, `GET /api/projects/:id/pipelines/:pipelineId`, and `POST` there with `{action: "advance" | "stop"}` for a person.

### Fan-out and what moved

`buffalo.fanout` sends one skill, or one plain question, to every project in a target (all, a group, or project ids), handed to a runner (the calling agent unless it names a teammate's agent). Paused projects are left out. `buffalo.fanout_result` reads the run back as one table, failures first. When the client supports MCP sampling, the caller's own model writes a three-line summary; otherwise it gives counts by result with the failures named. Buffalo's servers never call a model. `buffalo.what_worked` lists what moved after each ship (a deploy, a release, or work closed with a check) in the last 90 days: each measure's last value in the week before and after, checks whose result changed, and serious open work. These are before-and-after readings, not causes. With `shared: true` it reads an anonymous pool across builders (stage, kind of ship, kind of number, median change; a line only once three ships from two or more projects share it), closed until `PROJECT_RECORD_SHARED_OUTCOMES` is set. HTTP: `POST /api/projects/fanout`, `GET /api/projects/fanout/:runId`, `GET /api/projects/outcomes`, `GET /api/projects/outcomes/shared`.

### The board in the chat

`buffalo.board` shows every project as one board inside the chat (an MCP App at `ui://buffalo-projects/board.html`): what needs a person first, then each project's condition, stage and what's left to the next one, open work and next step. A row opens to its open work, where an item can be handed on or marked done within the same rules as `buffalo.hand` and `buffalo.loop`. Approving a request or answering a question is a person's act, so those open the project on Buffalo. Hosts without Apps get the same board as text.

### Changes and funding

`buffalo.project` with `since` (the `changesCursor` from an earlier read) returns `changes`: everything recorded on the project after it, oldest first, each with when it happened, its kind, who did it (agent label and the person holding the key), a summary, its data (a check's result, a deploy's undo, a submission's program), its source and when that source last stood behind it. Every read returns a fresh `changesCursor`, so a teammate's agent catches up without anyone writing a status message. The cursor never passes a minute before now: a change from the last minute can come again with the same id, so a write that commits late is never skipped. An empty project still returns a cursor to follow. HTTP: `GET /api/projects/:id/changes?since=`.

Company facts are the brief's `company` section, one `key: value` per line: `place`, `founded`, `team_size`, `raised`, `sector`, `certifications`, with the same places and sectors `/funding` rules decide on. A malformed line is refused with the format. People write them; an agent proposes one with `buffalo.propose` and the owners hear it as a question to confirm. A key keeps one line: a newer one replaces the older.

`buffalo.funding` (`GET /api/projects/:id/funding?program=`) is read-only and needs the project's own key; the public `/mcp` never reads a private record. Without a program it lists every open program, open to this project first by its confirmed company facts, marks the ones someone on the project already applied to, and asks each missing fact once across all of them. With one it returns the program's packet: each stated rule quoted from the organizer's page, answered by a confirmed fact (who confirmed it, when) or asked; what the page says; what the record shows with sources and dates; and earlier submissions. The agent drafts from the packet, a person sends the application, and the agent then records `kind: submission` with `data { programId, receiptUrl }`. Nothing here applies for anyone.

## Changing MCP

1. A new public read ships to MCP in the same change, registered where its endpoint composes tools (`apps/web/app/mcp/publicServer.ts`).
2. Add a protocol test in `apps/web/app/mcp/publicServer.test.ts`. It runs the real handler and SDK, and checks tool count, endpoint parity and invalid input.
3. After deploy, call `tools/list` on `https://buffaloprojects.com/mcp` and confirm the tool is there. Merged is not shipped.
4. Never register a private write or a protected command on a public endpoint.
5. `pnpm --filter @buffalo/web mcp:usage` reports who is calling, from Cloud Logging. Needs gcloud, logged in. Flags: `--since 30d`, `--json`, `--self-check`. Our own tools send `x-buffalo-client` (`FIRST_PARTY_CLIENT_HEADER` in `src/lib/publicMcp.mjs`) and are counted as yours, never as outside use.
   - Quote readers and real reads, not callers. A probe only connects (scanners, directories checking we're up). An agent lists or calls tools. A real read is any tool call except `get_buffalo_projects_vision`, which directories call on connect. Readers back another day is the retention number.
   - Each listing points at `/mcp?via=<listing>`, and the report credits callers to it under "by listing". `via` is a lowercase slug of up to 40 characters, and anything else is dropped.
   - Usage lines are kept ten years in the `mcp-usage` log bucket, filled by the `mcp-usage` sink from 12/7/2026. The default bucket keeps 30 days. The report reads both and removes duplicates. Lines before 11/30/2026 were never collected.
