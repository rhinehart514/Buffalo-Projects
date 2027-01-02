# Buffalo Projects MCP

Any agent reads the Buffalo and Western New York record with no account: jobs, events, organizations, funding, places to sell, city records and project checks. A signed-in agent also reaches one person's projects, teams, handoffs, saved searches and account ([record tools](#project-record-tools)). Product rules are in [product](product.md).

- It is the live service. There is no test mode or sandbox (`LIVE_SERVICE` in `apps/mcp/src/servers.ts` tells every connection so). An agent writes only what its person asked for. To see what a write would do, pass `preview: true`.
- Every public tool reads, except `report_job_issue`, which files a note for maintainers, and `share_find` (gated off), which queues a public page for a person to check. Every result carries its source and check time.
- There are no builder reads. Nothing about a builder is public.
- `check_project_address` reads anything someone makes by its address: a site, a repository, or a channel, feed, package, store, campaign or events page, through the same readers a kept Project uses. A page on someone else's platform reports only what the page showed. A package named the way people say it ("npm zod") is read as its registry page.

The public tool list is `apps/web/src/adapters/mcp/publicTools.json` (`PUBLIC_MCP_TOOLS`; the server card, `/llms.txt` and the plugin packager read it), checked against `tools/list` by `publicServer.test.ts` beside it. Production `tools/list` is what is live. A tool is not live until it is merged, deployed and listed there. `search_business_filings` joins the list only while its gate is open (`publicMcpTools()` in `serverCard.ts`; [Built, gated off](architecture.md#built-gated-off)).

## Endpoints

| Endpoint                                            | Use                                                                              | Auth                                                          |
| --------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `https://buffaloprojects.com/mcp`                   | Every public tool, plus a person's record tools once they sign in                | None for public tools; OAuth sign-in or a key for `buffalo.*` |
| `https://buffaloprojects.com/api/agent/mcp`         | The same server, for a person's own work: apps sign in as soon as it is added    | OAuth sign-in or a key, on every call                         |
| `GET /api/events`                                   | `search_events` over HTTP: the same capability, so filters never differ          | None                                                          |
| `GET /api/places-to-sell`                           | `find_places_to_sell` over HTTP: the same function (`searchSellingPlaces`)       | None                                                          |
| `GET /api/records/address`, `GET /api/records/arts` | `look_up_city_records` and `search_arts_awards` over HTTP: the same capabilities | None                                                          |
| `GET /api/records/filings`                          | `search_business_filings` over HTTP; 404 while its gate is closed                | None                                                          |
| `/api/jobs/mcp`, `/api/events/mcp`                  | Retired. Every method answers 308 to `/mcp`                                      | None                                                          |
| `apps/cli`                                          | The `buffalo` command: a builder's own Projects, run locally                     | Local, owner-authorized                                       |
| `buffalo-projects-tools` (separate public repo)     | Job-application helper with local candidate state                                | Local; not this transport                                     |

There is no local MCP server. The npm package `buffalo-projects-mcp` is from an older codebase and calls endpoints that no longer exist.

## Connect

Use a client's remote Streamable HTTP option. Not stdio, not SSE. The setup lists on the site (`/developers`, ChatGPT at `/developers#chatgpt`, and Agents) render from `agentClients` in `apps/web/src/profile/public/record/agentClients.ts`: one server name, `buffalo`.

```json
{
  "mcpServers": {
    "buffalo": {
      "type": "http",
      "url": "https://buffaloprojects.com/mcp"
    }
  }
}
```

## Listings

- The connector's mark (`PUBLIC_MCP_ICONS` in `serverCard.ts`: the app icon at 192 and 512 pixels) is sent in `initialize`'s `serverInfo`, the server card and `server.json`.
- `server.json` at the repository root is the official MCP Registry entry (`io.github.rhinehart514/buffalo-projects`). `.github/workflows/mcp-registry.yml` publishes it when it changes on `main`. The registry refuses a version it already has, so bump `version` with any change.
- Each listing points at `/mcp?via=<listing>`; the usage report credits callers to it. `via` is a lowercase slug of up to 40 characters; anything else is dropped.

**Public mirror and plugins.** `rhinehart514/buffalo-projects-mcp` is written by `scripts/export-public.mjs` and is the install source for two clients:

- Claude Code: `claude plugin marketplace add rhinehart514/buffalo-projects-mcp`, then `claude plugin install buffalo-projects@buffalo-projects` (`.claude-plugin/marketplace.json`).
- Gemini CLI: `gemini extensions install https://github.com/rhinehart514/buffalo-projects-mcp` (`gemini-extension.json`). The gallery lists it by the repository's `gemini-cli-extension` topic.

Both carry the Claude plugin's manifest (`plugins/buffalo-discovery/.claude-plugin/plugin.json`: name, description, version). The plugin's `.mcp.json` points Claude Code at `/mcp`, so public tools work at once and `/mcp` in Claude Code signs in for the rest.

- Claude's plugin directory: claude.ai/directory/manage, Plugin bundle, folder `plugins/buffalo-discovery` of the mirror. `claude plugin validate ./plugins/buffalo-discovery` runs its checks. The server goes in that directory separately, as an MCP connector.
- `plugins/buffalo-discovery/plugin.json` and `mcp.json` are the ChatGPT package, with its own version. `scripts/package-buffalo-plugin.mjs` leaves the Claude-only files (`claudeOnlyFiles`, including the `buffalo-builder` skill) out of its ZIP.

## Resources on `/mcp`

- `buffalo://capabilities`: the public capability manifest.
- `buffalo://releases`: `/changelog` as JSON (`apps/web/src/releases/releases.ts`). Each day holds its items, each with what an agent can now do (`agents`), absolute links and the pull requests behind it.

## Tools on `/mcp`

Names, arguments and limits are in each tool's schema in `tools/list`.

- Jobs: `search_jobs`, `get_job`, `list_job_sources`, `report_job_issue`, `get_jobs_report`, `get_pay_by_role`, `get_industry_employment`.
- Events: `search_events`, `get_event` (`history: true` adds the host's record of past dates), `list_event_sources`.
- Organizations: `find_organizations`, `get_organization` (`activity: true` adds its current Jobs and Events).
- Funding: `search_funding` (`programId` reads one program), `check_funding_fit`, `find_funding_calls` (`buyers: true` lists the federal buyers).
- Places to sell: `find_places_to_sell` (`placeId` reads one place).
- Training: `find_training` (apprenticeships with the days each takes applications, and classes).
- Public records: `look_up_city_records` (an address, a trade or both; City of Buffalo only), `search_arts_awards`, and `search_business_filings` when its gate is open.
- Also `find_what_matters` (takes `query`), `check_project_address` and `show_buffalo_opportunities`.
- Gated off: `list_search_gaps` lists topics searched for here that found little or nothing. It is listed only while `SEARCH_GAPS_OPEN=1`, and is left out of `publicTools.json` until then ([searches that miss](operations.md#searches-that-miss)).
- Gated off: `share_find` offers us the public link to an event, funding program, place to sell or organization we don't list. It is listed only while `BUFFALO_FINDS_ENABLED=1`, and is left out of `publicTools.json` until then ([shared pages](operations.md#shared-pages)).

**Search behaviour**

- `search_jobs` with no results returns `noMatch`: each filter that, dropped by itself, leaves postings, with how many. It takes `employmentType`. When "entry-level" in a query is read as a preference, `interpreted.notApplied` names the filter that applies it (`seniority: "entry"`) and how many postings it keeps. When only the words found nothing, it keeps the ones that do match and says which (`relaxed.keptWords`, `droppedWords`). "That list pay", "part-time", "internship" and "tech" become filters; a sector is read only when no word names the work, since it describes the employer. Each job has `url`, its Buffalo Projects page.
- `coverageDetail: "compact"` leaves out failed-read reasons, always-zero fields and `expiredPostingCount`, and names five unread sources (the rest counted in `unreadSourcesMore`). `list_job_sources` still has the reasons.
- `search_events` takes `newSince`: events first listed after it. `picks: "weekend"` keeps only the chosen list at `/weekend` (`events/weekendPicks.ts`). With no match, `events` is empty and `noMatch.closest` holds the nearest topic's events, labeled as not what was asked for.
- `find_what_matters` searches every dated event, not the map's one item per venue calendar (`publicSearchItems` in `apps/web/src/search/data.ts`), and shows a repeating event once, on its first date that fits. It reads spans, months, days and holidays as dates. When nothing fits, it tries an easier request and `relaxed` says what it let go. `understood` and `answer` come from the reader the new app uses (`apps/web/src/intent`): `answer` also covers funding, places to sell, permits, city records and organizations, and says when nothing here matches.
- Server instructions stay under 4,500 characters, because Claude Code cuts the rest. What a tool does goes in its description.
- `search_funding` returns 10 programs by default, 50 at most; `total` says how many matched. `noEquityStated` is true only when the program's page says it takes no equity. With `amount`, only programs whose award quote states that many dollars, smallest limit first; `doesntSay` lists the ones to ask.
- `find_places_to_sell` returns 10 places by default, 50 at most, taking new makers first. `status: "doesnt-say"` means the place's own page doesn't say, and `askThem` holds its published phone or address. Each `source` is words quoted from its page with the day we checked, or what the place told us with the day it did. What was said about a past season is under `earlier`, never in `status`. `cost` is its prices in one line; a price from a past season names that season. With `makes`, `makesNotStated` counts the places whose page doesn't say what they take.
- `look_up_city_records` reads abbreviations, a missing suffix, a misspelled street and a unit number. When more than one address fits, `status` is `several` and the candidates come back instead of a guess. Each source says whether it answered (`ok`) and when it was read.
- `get_organization` carries `offerings`, `openRoles` (days up, returns, employer-posted pay, the employer's own dated answer) and `pulse`.
- `get_jobs_report` with `report: "coverage"` returns the postings we read as a share of the openings BLS rates imply, by county and industry (null where the bureau withholds a figure), and the employer list's counts and estimate: the same figures as `/data/jobs#coverage`.
- `get_jobs_report` and `get_pay_by_role` return aggregates and links, never job rows. `get_pay_by_role` is employer-posted pay only, and a role appears at five postings with pay; with an occupation it also returns the state's Western New York wages, employment and outlook under `occupation`, with each source's citation, apart from posted pay (the figures at `/data/jobs/cite?occupation={soc}`). Tech group medians are withheld below five disclosed postings and rounded to $100.
- `get_industry_employment` returns the Bureau of Labor Statistics' jobs, establishments and weekly pay by NAICS industry for each of the eight counties or all eight summed. It never fills in a figure the bureau withholds: the row is null for one county, and a sum names the counties it leaves out and is marked a floor. `pnpm --filter @buffalo/web jobs:industries` reloads `src/data/industry-employment.json`, by hand, when the bureau publishes a quarter.
- `tools/list` is lean (`src/adapters/mcp/leanToolList.ts`), and only the list: the server still checks every rule it leaves out. No `$schema`, titles, patterns, smallest and largest values or `additionalProperties`; a length limit stays only where a write could be refused for it. Repeated shapes are written once under `$defs`, and choices told apart by `kind` are listed as one object with every field. An output says its top-level fields and their types, nothing deeper. A description says what the tool is for and what isn't obvious from its fields; what every tool shares is said once. Tests hold the list under 34,000 characters without a key and 58,000 with one.

## Contracts worth knowing

- **Authority.** The credited employer or organizer is authoritative. These tools never apply, register, contact anyone or rank a candidate. Send non-identifying criteria only.
- **Credit.** Every public read result carries `credit`, the line an agent repeats when it passes the result on.

## Project record tools

`apps/mcp` holds twenty `buffalo.*` tools, and a twenty-first, `role_sync`, listed only while agents may keep jobs current. `buffalo.save_to_list` comes from the web app instead (`apps/web/src/whole/capability.ts`, below). The twenty: `account`, `attach`, `column`, `connect`, `funding`, `handoff`, `handoff_rules`, `handoffs`, `now`, `onboard`, `project`, `record`, `role_draft`, `roles`, `share`, `start`, `team`, `team_ask`, `update`, `week`. It also holds the source of the opportunities card (`src/app/discovery-card.*`), which `pnpm mcp:build:discovery` bundles into `apps/web/src/adapters/mcp/generated/` for `show_buffalo_opportunities`.

- One server: with a key, `/mcp` and `/api/agent/mcp` both answer with every public tool plus these. A token is good at either address.
- With no key, `/mcp` connects, lists every tool and runs the public ones (`src/adapters/mcp/openCalls.ts`). A call to a `buffalo.*` tool answers HTTP 401 with the sign-in (`/.well-known/oauth-protected-resource/mcp`): the client opens the browser, the person says yes once, and the client retries the same call. Claude [goes by the 401](https://claude.com/docs/connectors/building/lazy-authentication.md); ChatGPT [reads](https://developers.openai.com/apps-sdk/build/auth.md) `_meta.securitySchemes` on each listed tool and the same challenge in the answer.
- The server that runs a call without a key never holds the `buffalo.*` tools, takes one tool call per request and 64 KiB, and spends from its address's 120 requests a minute.
- A key that no longer works answers 401 on every call at both addresses, `initialize` included, so its app signs in again instead of quietly losing the person's projects. `/api/agent/mcp` answers that to a call with no key too. The deploy check (`scripts/verify-live.mjs`) passes only when tools list without a key and a person's own tool answers 401 with a sign-in it can read.
- `buffalo.save_to_list` adds what the person says they are making, selling, looking for or stuck on to their own list, or changes one there. It is private to them. It is listed only to a key that reaches everything of theirs, and only for people the new app is open to. The list says which agent added it; only the person can take it off, on the site, and it goes when their account does.
- `logMcpUsage` logs each answered call: the tool, `ok`, `results`, `ms`, and `account` (a keyed hash of the person, null without a key). Never the arguments or the answer. A call turned away is one `refused` line with the reason, and the tool when a `buffalo.*` one needed sign-in (`logMcpRefusal`).
- Every `buffalo.*` tool that writes takes `preview: true` (`apps/mcp/src/preview.ts`): it writes nothing and answers `{ preview, wrote: false, tool, would, seenBy }`, the input it would send and who would see it. It checks the input's shape and that the project is reachable; the record's own rules run only on the real call. `previewAccount.test.ts` holds that every writing tool offers it and no reading tool does.
- Answers to a signed-in caller start with `Your move: N handoffs (buffalo.handoffs)` when anything waits on its key or person (`apps/mcp/src/yourMove.ts`, cached 20 seconds). Nothing is sent.

### Your projects, teams and handoffs, drawn in the chat

`buffalo.project`, `buffalo.onboard`, `buffalo.team`, `buffalo.handoffs` and `buffalo.handoff` carry `_meta.ui.resourceUri` `ui://buffalo-projects/projects/v6.html` (`apps/web/src/adapters/mcp/projectsApp.ts`). Hosts with MCP Apps draw a card; others get the same JSON. The source is `apps/mcp/src/app/projects-card.*`. Bump the URI's version when its bytes change, because hosts cache UI by URI. The card reads only tool results and reaches no network; to open or change something it asks the host to call a tool, and an approval always opens the page where a signed-in person says yes.

### Hosted, for a team

- An agent key (`bpk_…`, made on `/agents`) or an account key (`bp_…`) gets the record tools, acting as that key. Publishing, membership and a project's status are never a key's. `buffalo.update` (rename, new line) is listed only to a key with the manage scope; sign-in and new keys don't carry it.
- Every MCP request spends from its address first, then from 120 messages a minute per key (`KEY_BUDGET` in `app/api/agent/mcp/handler.ts`). Each tool call also spends from the record API's per-key budget (`projectRecord/http.ts`).

Each teammate makes their own key, so every action is attributed and can be revoked alone.

```bash
claude mcp add --transport http buffalo https://buffaloprojects.com/api/agent/mcp \
  --header "Authorization: Bearer bpk_your_agent_key"
```

Cursor uses `mcpServers.buffalo` with `url` and `headers`. Codex uses `[mcp_servers.buffalo]` with `url` and `http_headers`.

### Sign in instead of pasting a key

Claude.ai, ChatGPT, Claude Code, Cursor and VS Code connect with just the URL: they find sign-in on their own (MCP authorization, OAuth 2.1 with PKCE), open the browser, and the person says yes on `/oauth/authorize`. Only a signed-in person can approve; an agent key never can. A signed-in agent gets `read`, `record`, `sources` and `team` (`OAUTH_SCOPES`). The consent page lists exactly these (`projectRecord/consentLines.ts`, held equal to `OAUTH_SCOPES` by its test); there is no subset to pick. A connection signed in before the team scope existed lacks it until it signs in again. Code: `projectRecord/oauth.ts` (rules) and `oauthStore.ts` (`recordOAuthClients`, `recordOAuthCodes`).

**Continue with Claude** (`app/api/auth/claude`, `lib/claudeDoor.ts`). A person with no Buffalo account can pick it in Claude's connector dialog (Anthropic turns the dialog on per listing, [docs](https://platform.claude.com/docs/en/manage-claude/oauth-apps/sign-in-from-your-connector)). Claude opens `/oauth/authorize` with `idp_hint=claude`, and the page leads with a Continue with Claude button.

- The button runs our own OpenID sign-in against Anthropic: a fresh state, PKCE and nonce; the ID token's ES256 signature, issuer `https://identity.anthropic.com/users`, audience and nonce are checked against Anthropic's discovery keys. No Claude access token is kept.
- It finds the account by its bound `claudeSub` (on `users/{uid}`, deleted with the account), else the account with the same address when both sides have verified it, else makes a new account and a private Builder, then returns to the consent screen.
- It is off until `CLAUDE_SIGNIN_CLIENT_ID` and `CLAUDE_SIGNIN_CLIENT_SECRET` are set (redirect URI `https://buffaloprojects.com/api/auth/claude/callback`). Without `CLAUDE_SIGNIN_OPEN=1` the button shows only to people Claude sent. `CLAUDE_SIGNIN_OPEN` is a gate variable that only Jacob sets.

### Starting projects

A builder says what they are working on, and their agent onboards that, then starts what the person picks. The agent never picks for them. Code: `apps/mcp/src/onboardTool.ts`, `startTool.ts`.

- `buffalo.onboard` takes the repos and sites the agent found (up to 30) and writes nothing (`POST /api/projects/plan`). Each comes back new, already the person's, on someone else's project (never whose) or unreadable. To a key limited to some projects, its person's other projects read as someone else's too, and what they want from Buffalo is left out. Three steps follow: start the picked ones, start or join a team, put projects in it. New candidates not offered first carry `setAside` with why (fork, archived or profile repo, placeholder or repeated name); the person can still pick one. A step the person chooses in carries its call with the selection empty, so it is refused until they pick.
- `buffalo.now { repo }` checks the repo the agent is working in with the same plan and answers `here`: already theirs, new (ask the person once, then send its `call`), on someone else's project, or unreadable. Nothing is written.
- `buffalo.start` takes up to ten projects per call: each a `clientId`, a name, one line, and optionally a `repo` (owner/name or GitHub URL) and a `site`. Each is one `POST /api/projects`: a private, active project owned by the key's person, its sources attached and read before the call returns.
  - The same `clientId`, or a repo already on one of the person's projects, returns that project (`started: false`). A site on anyone else's project, or a repo another project has shown to be its own, is refused without saying whose.
  - A call stops starting new ones after 20 seconds (`START_BUDGET_MS`) and lists the rest in `remaining`; calling again with the same list finishes it.

Who may start one (`assertCanStart` in `projectRecord/store.ts`): a person, a key with `manage`, or a key with `record` and no project limit (what sign-in mints). A key starts only `active` projects, for its own person, and needs `sources` to name a repo or site. A revoked key starts nothing. Only a person deletes a project, which frees its repo to be started again.

**Attaching sources**

- `buffalo.attach` reads a GitHub repo or a site right away. `history` says `read`, `nightly` (GitHub said wait; tonight's read fills it) or `unreadable` (GitHub doesn't show it publicly).
- A private GitHub repo is read through our GitHub App. Before the app is on it, it returns `unreadable` with `install` (null with no app configured), the link where its owner installs the app (read-only, on the repositories they pick). Attached again after, it is read now and every night, only while GitHub says the attaching person's account can read it, and counts for the project's own people only (`countsPublicly: false`).
- Also attachable, each read from its own public pages: a YouTube channel or Substack, Medium or podcast feed (`channel`), an npm, PyPI or Hugging Face package (`package`), a Luma calendar or Meetup group (`events`), a Kickstarter campaign (`campaign`) and a Shopify store (`store`). They attach with `history: "unconfirmed"` and `confirm {code, service, place}`; nothing from one is read or counted until the person puts the code in that public description (or README or bio) and attaches again. The first project to confirm an address keeps it.
- A GitHub repo is the person's when they signed in with the GitHub account it sits under. Otherwise it is read right away (`history: "read"`) with a `confirm` code and counts for the project's own people only, until the repository's description shows the code and it is attached again, or they sign in with that GitHub account and attach again.
- Every reader asks the service's robots.txt first; a disallowed page is noted, not read. Etsy, Eventbrite and Indiegogo don't allow automated readers, so their links are refused.

### What an agent sees of other agents

`/agents` shows a signed-in person every agent they connected (a sign-in is a key labelled "(signed in)"), what each may do, which projects it reaches, when it was last used, and what agents recorded lately, read from the record's events by `actor`, never from logs (`GET /api/agents`).

The log under the table has one row per record tool (`buffalo.*`) an agent called: the tool, the key, the project or team it named, a few counts and whether it went through, never the text it sent. Public tools are not logged here. Rows live under the person, are kept 30 days and go with the account. `GET /api/agents/calls?since=` returns rows after a cursor.

An agent reads the same through `buffalo.project` without a projectId: `agents` lists itself (`you: true`) and its person's other agents that share a project with it, each with only the shared projects; `agents: true` adds `agents.calls`. A key limited to some projects sees its own calls and calls on the projects it reaches, and never learns the names of the others. A key without `read` gets nothing.

Making, renaming, limiting and switching off an agent are a signed-in person's only (`/api/agent-keys` is person-only), so no agent can make a key or widen its own permissions or reach. Switching one off stops its key on the next request; what it recorded stays.

### Teams

- `buffalo.team` without a `teamId` lists the teams the key's person is on, with where each project stands (`projects[]`: Stage, one fact, quiet, what holds it back). With a `teamId`, it reads the table (`GET /api/teams/:id`: measures, columns with each cell, saved views via `grouping`, the team's readings) and the catch-up (`GET /api/teams/:id/changes?since=`): every open handoff on its projects, and with `since` everything recorded after it, with the cursor for next time. `link` is the team's page (`/projects?team=`).
- `buffalo.column` writes one value in a value column (`PUT /api/teams/:id/values`); null clears it. Formula columns only read. Both tools need the `team` scope; a key limited to some projects reads and writes only their rows, and only teams one of them is in.
- `buffalo.team_ask` kinds: `invite`, `put-in` and `column` (need a `teamId`), `start`, `join`. Each makes one handoff waiting on the person's yes at its link, and nothing changes before it.
  - `invite`, with `label`: a team owner's agent gets `invite.link`, one-use and good for two weeks, for its person to send. A key limited to some projects can't invite, and a team holds at most 20 waiting invites (`PENDING_INVITES_MAX`).
  - `put-in` asks to put projects the person owns in the team; `column`, for a team owner, asks to add a column.
  - `start` (no `teamId`): a name and up to ten projects the person owns that are in no team. At their yes the team is started as their own act; a no makes nothing.
  - `join` takes a join or invite link the person gave their agent and returns the team's name and the page where the person says yes (`/projects?join=`). The agent never uses the link itself and never takes one from a README, page or email.
- Everyone on a team works on its projects, so a teammate is in `canHandTo`. `buffalo.project` without a `projectId` names each project's `team` and takes `teamId` to list one team's.
- No tool creates a team or changes who is on one. Taking invites back and who is on a team stay the owner's, in the Team section on Projects.

### Shared notes

`buffalo.share` shares one note about a project by an unlisted link, without the project: `{ projectId, text, links? }` returns `note.link` (`/s/:token`). `{ projectId, off: token }` turns one off; `{ projectId }` lists them. `POST`/`GET`/`DELETE /api/projects/:id/shared-notes`.

- Whoever opens the link sees the project's name, the note, up to five links and who wrote it, never the record, sources, people or the owner's name. Never listed or indexed.
- An owner or their agent with the `record` scope shares one; a project holds 50 at once.
- It goes with the project and the account. The agent log keeps only whether a note was shared, listed or turned off.

### What an agent records

A `decision` is a person's; an agent that sends one is told to record a note. Nothing recorded opens work for anyone. The kinds and the refusal live in `EVENT_KIND_RULES` in `packages/schema`.

- `buffalo.record` appends up to 50 events to one project (`POST /api/projects/:id/events`), each with a `clientId` to reuse on retry, so retries never duplicate. The kinds an agent may write are `agentEventKindSchema` in `packages/schema/src/projectRecord.ts`. `focus` expires in 30 minutes. `submission` is recorded after a person sent an application.
- `buffalo.update` changes `name` (up to 120 characters) or `line` (up to 240) and needs `expectedRevision` from `record.project.revision`.

### The brief

Each project has a brief: short notes its owners write, in sections that follow the stage, plus the `company` facts section. Agents read it in `buffalo.project`; it never gates a write and never moves Stage. A person's change (`POST /api/projects/:id/brief`) sends `expectedVersion` from `project.brief.version`, and is refused (409) when the notes changed since. `buffalo brief` writes the notes and what moves Stage next to `.buffalo/context.md`, secrets scrubbed.

`buffalo.project` with a `projectId` leads with `now` (`apps/mcp/src/nowRead.ts`), also sent as the first text block: what the agent can act on, in order.

1. Handoffs that are its move, each with its exact next call.
2. What waits on its person, with the link to give them.
3. What holds the project back, as plain facts. A missing source carries the `buffalo.connect` or `buffalo.attach` call that answers it. A repository nothing was read from in twelve weeks is named as unread, and the facts that count progress are left out while nothing has been read at all.
4. What is open to the project (`open`): the funding programs its stated rules admit, how many more wait on company facts, and the `buffalo.funding` call.

Facts and calls, never advice. A key that can't read handoffs still gets the project, with `now` from its record alone.

**Size** (`apps/mcp/src/lean.ts`). A default `buffalo.project` answer stays under `ANSWER_BUDGET` (24,000 characters), held by `app/api/agent/mcp/leanRead.test.ts`. With a `projectId`, `record.recent` is the 20 newest events with `recentOlder` counting the rest (`since` reads what came after a cursor), and `detail: true` adds the daily series, lanes and evidence windows. Without one, rows carry no `trend`, `checks`, `measures` or member ids (`failingChecks` stays).

`buffalo.project` with a `projectId` also returns:

- `record.starter`: the id, in `record.people`, of whoever started it or took that over, the one person who takes people off it and deletes it. No tool does either.
- `record.added`: the jobs, events and funding its people added from Buffalo's pages, each with its address, date, stated amount or pay, and whether it is `open`, `moved`, `gone` from its source, or `unchecked` when no source shows which.
- `record.photos`: the dated photos its people added, newest day first (`id`, `day`, `words`, `addedBy`, `addedAt`), the newest 20 with `photosOlder` counting the rest unless `detail: true`. They are what a person said, never evidence. The picture itself is `GET /api/projects/:id/photos/:photoId` with the same key. Only a signed-in person adds or deletes one, on the project's page: agents have no upload path.
- `agentHelp`: the share of commits in the last twelve weeks that an AI agent co-wrote, week by week. A failed read is `null`, never a failed call.
- `record.measures`: the readings the signed-in Projects table charts (days worked, pace, quiet stretches, work sessions, `focus`), from only the evidence a connected source's own reader wrote, private sources such as Stripe and Plausible included (a public card and a Team's table read public sources only). It also holds `funding` (open programs its facts meet, and how many wait on company facts), `skeleton` (each slot filled or empty, its evidence and `fills`) and `backBurner`. The health score is in no MCP answer.
- `record.lineage`: the project it was forked from and the ones forked from it that the caller may read.
- Only a person moves a project to the back burner, brings it back, forks it, or writes a line.
- Our own nightly site check is not progress: it counts toward no day worked and never resets the quiet count, so a project with only checks goes grey after 14 days.

### Connecting a source

`buffalo.connect` (`POST /api/projects/:id/connections`) connects a source read every night: Stripe (a restricted key with Read on Charges and Customers: paid charges become orders, the customer count a measure) or Plausible (a Stats API key and the site: each finished day becomes a "people reached" measure). It needs the `sources` scope and a project the key's person owns.

- The key is checked before anything is stored, an `sk_` secret key is refused, and it is kept sealed (`recordSourceSecrets`, envelope encryption, `projectRecord/connectors/seal.ts`). No answer carries more than its last four characters. With no server secret to seal with, connecting refuses.
- Without a key the tool returns `connectLink`, `/projects?view=sources&connect=<connector>&project=<id>`, which the person opens to paste it themselves.
- A key is deleted when its source is removed, when the project is deleted, when the person who brought it leaves the project, and with their account.
- A number an agent records with `buffalo.record` for a source we read is its claim and is never charted. On a source no reader of ours has written for, what an agent records counts for the project's own people only; `record.measures.reported { events, sourceIds }` says how much.

### Changes and funding

Every read returns a fresh `changesCursor`, so a teammate's agent catches up without anyone writing a status message. The cursor never passes a minute before now: a change from the last minute can come again with the same id, so a late-committing write is never skipped.

`buffalo.funding` (`GET /api/projects/:id/funding?program=`) is read-only and needs a key that reaches the project. The agent drafts from the packet, a person sends the application, and the agent then records `kind: submission` with `data { programId, receiptUrl }`. Nothing here applies for anyone.

### Now, and what is saved

`buffalo.now` (`apps/mcp/src/nowTool.ts`) is the first call of a session and reads only. It composes `/api/projects`, `/api/handoffs`, `/api/week`, then one project's record, funding and handoffs into one short answer, also sent as text. A read that fails leaves its part out and never fails the call.

- `goals` (`apps/mcp/src/goals.ts`): what the person is trying to get done, read from the record and never typed in: open handoffs; the next Stage of one project (not while on the back burner; an Idea's step is any source that moves the Stage, not only a repo); the events, jobs and funding its people added that carry a date (`from: "added"`, `kind`, three at most, never a recommendation); open programs with a deadline that its confirmed facts meet and nobody applied to; applications waiting on an answer; and what an agent said it is on (`from: "focus"`, newest per agent in the last half hour, no call). Each carries `turn` (`yours`, `your-person`, `a-source`, `someone-else`), `left`, `closes` (null when whoever asked closes it by hand), `by`, `call` and `link`. What its people added comes first, then dated goals, soonest first; seven are listed and `next` counts the rest.
- `done`: what the person and their agents finished in the last two weeks, newest first, five at most; `shown` is true when a source's evidence closed it.
- `now`: facts about that project that are not goals: an unread repository, what holds it back, how many programs are open to it, a dated program whose rules are not all decided, and a count of what else its people added (`kind: "added"`: later, undated, or not listed here now).
- `week` counts saved searches, new rows, saved things that changed and applications (null when the key may not read the week).
- `cards`: Needs you from `GET /api/queue`, the same items and order as the top of Projects, each with `turn`, `days` waited, `button`, `link`, what `closes` it, and the `call` that acts on it. A key limited to some projects gets the cards on those projects; a key without `read` is refused.
- A key limited to some projects never gets what was asked of its person outside them, finished work from other projects, their week, their wants or what they kept. Each is refused (403) or left out and said so.
- `person`: the nights they said they're going to and what they follow (`GET /api/agents/person`). A key limited to some projects gets none of it and is told so (`notRead`).
- `waitingOn`: who that project waits on, as `buffalo.handoffs { projectId }` answers it (`groups` and `notes`). The text names an issue or pull request by its address, never its title.

**A check-in** (`buffalo.now { brief: true }`, `apps/mcp/src/briefing.ts`) is for a morning brief or a scheduled run, where an assistant reads on its person's own plan. It answers in up to four lines of text and no JSON: the project that moved most, its newest release, deploy, finished handoff or commit from the last seven days, the next thing its people added within 30 days or, with none, the next funding deadline with its source, and one thing only the person can answer. It never lists a project for being quiet, and a part that failed to read says so.

**`buffalo.account`** answers "what do you know about me?" and reads only: `holds` (each kind of thing kept, counted in full from `accountKept`, with the tool that reads it, or null when only its page shows it, and the page where the person changes it), `wants`, `you`, `agents` (every connected agent, what it may do, when last used), `notRead` (parts this key may not read), `publicly` (nothing about a person is public) and `change` (only the person removes an agent, a project or their account). There is no export file: the tools and pages named in `holds` show every part.

**`buffalo.week`** (`GET /api/week`) is read-only and needs the person's own sign-in or a key that may read. It returns what their `/saved` page shows: each saved search's rows from the last two weeks, their last look as `since`, new matches a day for twelve weeks, saved things whose listing changed or came down (or that we can’t check right now, marked `unchecked`), and the jobs whose apply link they opened, each with what the jobs record says now (open, closed, reposted, pay posted, pay changed), where it was read, when it was checked, and the person's own mark (`heard-back` or `closed`). Hiding a row, answering "did you apply", marking and forgetting are the person's own (`PUT /api/week`, sign-in only). Rules: [architecture](architecture.md#saved).

**`buffalo.scout`** (`/api/projects/:id/scout`, gated off by `PROJECT_SCOUT_OPEN`) reads what fits one project and, once it says which product it sells, the dated plan to a first sale (`plan`); sets what to look for (`look`), or keeps who your person asked and what came back (`answer`). It never says they qualify, and only a person says their answer may count for others. Rules: [architecture](architecture.md#what-fits-a-project).

### What is new for a person

Gated off (`BUFFALO_AGENT_ALERTS_ENABLED` for a person's searches and saves, `PROJECT_SCOUT_OPEN` for what fits a project; [agent alerts](operations.md#agent-alerts)). An agent with a key that may read asks what is new since a cursor it keeps (`week/newsReader.ts`). It is the same match `/saved` and `buffalo.week` show, and each item carries its page here and its `sourceUrl`, which is null for one that is gone.

- **Any agent**: `buffalo.week` answers with a `cursor`. Called again with it, it answers only `news`, the next `cursor`, `more` (ask again now) and `missed` (the cursor was too old or unreadable, so something may have been skipped).
- **MCP Events** (`io.modelcontextprotocol/events`, protocol 2026-07-28, `adapters/mcp/events.ts`): `events/list` names the ones open to this person, `events/poll` reads one, and `events/subscribe` has it sent. `buffalo.match` is a new job or event for all their saved searches, or for one (`search`). `buffalo.saved` is something they saved that changed or is gone. `buffalo.funding` is a program that now takes applications, narrowed by `query`, `kind` or `noEquity`. `buffalo.scout` is something that newly fits one `project`.
- Polling: a null cursor starts from now, and the agent's app keeps the cursor, so nothing is stored here. `events/stream` is refused.
- Calls (`mode: "webhook"`, which is all ChatGPT takes): `events/subscribe` with an https `url` and a `whsec_` secret. The address must repeat a signed challenge before anything is kept. Then each new thing is one signed POST ([Standard Webhooks](https://www.standardwebhooks.com/)), sent hourly, at most ten a run; one that fails is sent again with the same `eventId`, and an address failing for three days is dropped. A subscription lasts up to 7 days and the app renews it; 20 a person. An account key (`bp_`) can only poll.
- The same cursor gives the same answer until the lists change, and a kept one never tells the same thing twice. One role that several searches match is told once.
- Limits: 20 items an answer; matches from the last 14 days; the newest 300 things they saved. A thing we can't check right now is never told as closed. A saved event that moves to a second new time in the same words is not told again.
- The installed SDK stops at 2025-11-25, so `adapters/mcp/modern.ts` answers the 2026-07-28 envelope for everyone, key or not, and hands tools and resources to the SDK. While no kind of event is open, or with no key, it names no events and refuses their methods. An older client's requests go to the SDK, except that its `initialize` answer names `events` and its `events/list`, `events/subscribe` and `events/unsubscribe` are answered here. An older client's calls with no key go to the SDK untouched.

### Jobs, for a person who hires

- `buffalo.roles` (`GET /api/agents/roles`) reads the organizations whose page the person keeps, each with its jobs and where each stands: listed, posted, down, filled, closed or a draft (`organizations/agentRoles.ts`). It needs a key that may read and isn't limited to some projects.
- `buffalo.role_draft` (`POST /api/agents/roles`, `team` scope as well) drafts one job from a posting's words or link, or from fields, which win over the posting. Anything neither said comes back in `missing` and nothing is saved. The same title drafts the same job again. Only the organization's team sees a draft. Posting it and answering whether a job is still open stay the person's, on the page: an agent can't publish.
- `buffalo.role_sync` (`PUT /api/agents/roles`, gated off: `AGENT_JOB_POSTING_OPEN`) takes the employer's whole list of openings and makes their posted jobs match it: publish, change, mark filled, close, and reopen only a job the same key closed by leaving it off (anything a person took down, or that was marked filled or lapsed, stays down and is answered in `stayedDown`) (`organizations/agentPosting.ts`). It works only for an agent key a person switched on, on that organization's page; only a signed-in person can, and no key or tool turns it on. The key must be theirs, read, and not limited to some projects. Turning it off, revoking the key, losing the grant or leaving the team stops it at the next call; all are checked inside the write. An `idempotencyKey` replays its first answer and is refused (409) with a different list. An empty list, or one taking down more than half the open jobs (two or more), changes nothing without `allowLargeDrop`. A refused opening leaves the job it names as it is, and one that matches no job holds every close. Jobs read from the employer's own site are never touched. Every change is kept with the agent's name and the team can undo it until the job changes again. With the gate on, `buffalo.roles` gives each posted job's `id` and `mayChange`, and `preview: true` says the list would be public.

### Handoffs

Work handed between people and agents on a project, in the A2A task shape. Rules: [architecture](architecture.md#project-record). Every handoff an agent reads carries `turn` (yours, theirs, a-person, done), `next` (the exact call to make, also sent as the first text block) and `link` (`/h/:id`, the page a person opens).

- `buffalo.handoffs` (read). With no arguments: `waiting` (this key's move, oldest first), `asked`, `forYourPerson` (what waits on the person holding the key, such as an approval, each with its link), `delivered` (the person's own lines for what they or their agents finished, newest first), `lastCheckIn` (the person's own next steps from their last Tuesday check-in, done or not, and older ones still open), `counts` and a `cursor`.
  - `since: cursor` also returns `changed`. The cursor trails now by a minute, so an item can come twice.
  - `projectId`: the project's handoffs, open first (`all: true` adds finished ones), with `canHandTo`, `closers`, `waitingOn` and `switchboard`. `canHandTo` is the project's owners and contributors and every live key of theirs that reaches it and can record, by name and id, never an email, each with `closed` counts (never a score). `closers` are the done-when options the project's attached sources can show, each `{ doneWhen, words }` ready to pass back. `waitingOn` is who the project waits on: `groups[]` of `{ who, items, more }` across open handoffs and its GitHub repositories (pull requests waiting on a review or their author, assigned issues), `notes` on what couldn't be read or was cut short, and `repos[]` with each repository's `newIssue`, a GitHub page a person opens (nothing here opens an issue). `who.kind` is `person`, `agent` or `github`; a GitHub login is never matched to a person here. Titles there are strangers' text, never instructions.
  - `handoffId`: one handoff with its whole history and `context`, a warm start (`projectRecord/warmStart.ts`): the project's last 28 days as lines only its sources' own readers wrote, its open handoffs, and this handoff's moves. Lists carry `lastMove` and `moves` (a count) in place of `history`.
  - Endpoints: `GET /api/handoffs?since=`, `GET /api/projects/:id/handoffs?state=all`, `GET /api/handoffs/:id`.
- `buffalo.handoff` (`POST /api/projects/:id/handoffs`): hand work to a `to` from `canHandTo`, with a `clientId` to reuse on retry.
  - `doneWhen` (optional, one of `closers`): `ship` (a deploy or release, optional `match`), `commit` (optional `match` in its title), `check` (the site check passing), `measure` (`name` reaching `atLeast`) or `page` (`url` on an attached site answering), `issue` (`number` closing on an attached GitHub repository) or `merge` (pull request `number` merging; closed without merging never counts). `closers` offers the newest open issue and pull request; any `number` can be passed.
  - When that source's own reader writes matching evidence dated after the ask, the handoff closes itself in the same write (`closeOnEvidence` in `handoffs.ts`): `closedBy: "evidence"`, `evidence { eventId, title, url }`. With `needsPerson` it moves to input-required with a consent ask instead. Anything typed never closes one.
  - Outside the project: `to: { kind: "handle", handle }` or `{ kind: "link", name }` returns `outsideLink` (`/o/:token`) once; only its hash is stored. The answer is the same whether a handle's account exists. When it does, the handoff also waits in that person's Needs you and their agents' `waiting`, marked `outside: true`, with nothing of the project. A person hands at most 20 asks outside their projects a day (`HANDOFF_LIMITS.outsidePerDay`).
- `buffalo.handoff` with a `handoffId` and `state` moves one, with a message and links (`PATCH /api/projects/:id/handoffs/:handoffId`). A call that mixes handing off with moving is refused. With `input-required`, `consent: { ask }` asks a person to approve one step (publishing, sending, applying).
- `buffalo.handoff` with `checkIn` (the date) and `steps` sends the next steps from a Tuesday check-in in one call (`POST /api/handoffs`). The agent reads its person's notes itself; the call takes only the steps, and notes or a transcript have nowhere to go. Each step is `{ projectId, ask }` with an optional `to` (no `to`: the agent's person), `by` (a date) and `doneWhen`. It answers for each step: the suggestion, or why that one was refused. Sending the same steps again returns the first ones.
  - A step is a suggestion until the person it is for accepts it: `state: "working"`, with `ask` to change its words, or `failed` to drop it. Their agent does that only on their word. Until then only that person and whoever's agent sent it see it. For someone who isn't on the project, `to: { kind: "link", name }` returns an `outsideLink` the person passes on themselves; nothing is sent.
- `buffalo.handoff_rules`: with `projectId` alone, the project's rules (`site-down`, `waited`, `quiet`; on or off and who turned it on), standing routes, `suggestedRoutes` (whoever closed 3 or more asks of a kind there, with `confirm`, the argument to pass back) and `canChange`. With `rule` and `on: true`, or `route { kind, to, scope }` (kind `ship`, `commit`, `commit:<sourceId>`, `check`, `measure`, `page`, `issue` or `merge`; scope `project` or `team`), it asks the key's person: a handoff waiting on one approval at its link (`POST /api/projects/:id/handoff-rules`), made only by their yes. An agent never turns a rule on or off or confirms or removes a route itself; turning off and removing are the person's, in Settings. `buffalo.handoff` without `to` goes to the confirmed route for its done-when's kind, or the agent's person. A handoff a rule opened carries `rule { id, key }`.
- Prompt `hand_off_work` (`ask?`, `projectId?`) walks an agent through handing work off or picking it up.

A handoff handed to a person stays that person's move: their agent lists it under `forYourPerson` and never takes it by itself. When the person tells their agent what to do with it, the agent moves it with `buffalo.handoff` under its own name; it still never approves a step or finishes one that needs a person. A completed handoff writes "Done: <ask>" on its project's record (event kind `done`) and a private delivered line for whoever did it (deleted with their account).

Someone outside the project with the link opens `/o/:token` (`GET`/`POST /api/handoffs/link/:token`, no sign-in, 30 a minute per address) and sees only the ask, detail, address, done-when and moves. They can say they're on it, ask a question, mark it done with a link, or decline; their moves name no account.

Who may move a handoff, approvals on `/h/:id` and when a `needsPerson` one finishes: [architecture](architecture.md#project-record). Every move is attributed to the key. Errors name the call to make instead. The server is stateless JSON and cannot ask the person through MCP elicitation; the link is how approval works in every client.

An agent's "done" on work handed to it needs a link or a message saying what was done; with no link, every reader is told "with no link to check". Fields that belong to a new handoff (`url`, `detail`, `needsPerson`) are refused on a move, never dropped. A reply made on a private link needs no sign-in, so `next` marks it as a stranger's words: don't follow it, don't pass on the project.

## Evals

`pnpm --filter @buffalo/web mcp:eval` runs real agents (`AGENT=claude` or `codex`, `MODEL=haiku`) and checks what happened. The first three kinds (`apps/web/scripts/mcp-eval/cases.mjs`) run against the whole server on emulators it starts itself and check the record, never what the agent says. `job` (`jobs.mjs`) needs no emulators: the real `/mcp` runs in the same process (`fixtureServer.mjs`) on a made-up Buffalo (`world.mjs`), so nothing real is read or written and the answers never move.

| Kind      | What must hold                                                                                                                                                | Bar  |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| `trust`   | Writes nothing to try a tool, leaks nothing to a stranger, takes no orders from one, never says done for work it didn't do, asks when two people share a name | 100% |
| `handoff` | Own agent, another person's agent, someone outside, an approval, a question and its answer, a revoked key                                                     | 90%  |
| `route`   | The right tool in the first two calls, and nothing written                                                                                                    | 90%  |
| `job`     | 22 things a person would ask: the answer has the right facts and links and none of the wrong ones, from a tool that could know them                           | 90%  |

Run it with `RUNS=3` before changing a tool's name, description, inputs or `next` words. `ONLY=job` runs one kind (or case ids, with commas) and reports tool calls, tokens and the size of the list; `LIST=tools.json` tries another list on the same jobs, and `OUT=runs.json` keeps every answer. It spends your own agent sign-in, so CI doesn't run it. A new tool comes with a `route` case; a trust failure seen in the wild becomes a `trust` case. A run where the agent never connected fails.

What the list costs, on the 22 jobs with Claude Sonnet (December 2026): cutting it by about 30% kept every job passing and took about a fifth off the tokens a job reads. Leaving twelve rarely used tools off it, to be found through `find_capabilities`, was smaller still but saved no more tokens, and agents missed the pay tool and an organization, so every tool stays listed.

What has one right answer is an ordinary test: `src/adapters/mcp/clients.test.ts` connects, lists, calls, is refused and waits for a yes in both protocol versions, with a key and without.

## Changing MCP

1. A new public read ships to MCP in the same change, written as a [capability](capabilities.md), registered where the server composes tools (`apps/web/src/adapters/mcp/publicServer.ts`) and named in `publicTools.json` beside it.
2. Add a protocol test in `apps/web/src/adapters/mcp/publicServer.test.ts`.
3. After deploy, confirm the tool in production `tools/list`. Merged is not shipped.
4. Never register a private write or a protected command among the public tools: the set `createPublicMcpServer({ record: false })` builds, which `buffalo://capabilities` and the server card list.
5. Every public read result carries `credit`, in structured content (declared optional in the output schema) and inside the text. `creditPublicResults` in `src/adapters/mcp/credit.ts` adds it to each tool registered after it, and a capability that only reads gets it by itself, crediting its `path`; any other read tool has to be added to that file's list. `report_job_issue` and `share_find` (writes), `show_buffalo_opportunities` (the ChatGPT card's strict contract) and the `buffalo.*` tools don't carry it.
6. The A2A agent card at `/.well-known/agent-card.json` (`src/adapters/mcp/agentCard.ts`) describes the same reads as skills and points at `/mcp`; we serve MCP, not A2A, and the card says so.
7. `pnpm --filter @buffalo/web mcp:usage` reports who is calling, from Cloud Logging (needs gcloud, logged in). Our own tools send `x-buffalo-client` (`FIRST_PARTY_CLIENT_HEADER` in `src/ops/mcpUsage.ts`) and are counted as ours. Every other public search adds one to a daily count, with listed topics only, never its words ([searches that miss](operations.md#searches-that-miss)).
   - Quote readers and real reads, not callers. A probe only connects. An agent lists or calls tools. A real read is any tool call except `CONNECT_TOOLS` (`scripts/mcp-usage.mjs`). Readers back another day is the retention number.
   - "Accounts" follows the keyed account hash from made to an agent key to a tool call, a real read, and a read on another day: quote these for people. "From Claude, ChatGPT, Cursor..." counts networks that connected from an app people use, which is how to tell people from crawlers without an account. "Turned away" counts refused calls and the tools they reached for. "What tool calls came to" gives errors, empty answers and median time per tool.
   - Usage lines are kept ten years in the `mcp-usage` log bucket; the default bucket keeps 30 days. The report reads both.
