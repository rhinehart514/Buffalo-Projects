# Buffalo Projects MCP

Mainly for a person's own work: signed in, an agent reaches their projects, teams, handoffs, saved searches and account ([record tools](#project-record-tools)). Every call needs a free Buffalo Projects account ([sign-in](#project-record-tools)).

- It is the live service with no test mode or sandbox, and the instructions every connection gets say so (`LIVE_SERVICE` in `apps/mcp/src/servers.ts`): an agent writes only what its person asked for, never a project, record, handoff or report to try a tool out.
- Beside a person's own tools, it reads the Buffalo and Western New York record: jobs, events, organizations, funding and project checks. Every public tool reads, except `report_job_issue`, which files a note for maintainers. Every result carries its source and check time.
- Nothing about a builder is public, so there are no builder reads.
- `check_project_address` reads anything someone makes by its address: a site, a repository, or a channel, feed, package, store, campaign or events page, through the same readers a kept Project uses. A page on someone else's platform reports only what the page showed, never the platform's certificate or sitemap.

The tool list is `PUBLIC_MCP_TOOLS` in `apps/web/app/mcp/serverCard.ts`, checked against `tools/list` by `apps/web/app/mcp/publicServer.test.ts`; production `tools/list`, called with an agent key from `/agents`, is what's live. A tool isn't live until it's merged, deployed and listed by `tools/list`.

## Endpoints

| Endpoint                                               | Use                                                                                                                               | Auth                                  |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| `https://buffaloprojects.com/mcp` and `/api/agent/mcp` | The same server at two addresses: a person's own Projects, teams, handoffs and week, plus every public tool                       | OAuth sign-in or a key, on every call |
| `GET /api/events`                                      | `search_events` over HTTP: one function (`searchAgentEvents` in `events/mcp.ts`) answers both, so filters and output never differ | None                                  |
| `/api/jobs/mcp`, `/api/events/mcp`                     | Retired. Every method answers 308 to `/mcp`, so saved clients keep working                                                        | None                                  |
| `apps/cli`                                             | The `buffalo` command: a builder's own Projects, run locally                                                                      | Local, owner-authorized               |
| `buffalo-projects-tools` (separate public repo)        | Job-application helper with local candidate state                                                                                 | Local; not this transport             |

## Connect

Use a client's remote Streamable HTTP option. Not stdio, not SSE.

Every setup list on the site (`/developers`, with ChatGPT step by step at `/developers#chatgpt`, and Agents) renders from `agentClients` in `apps/web/src/profile/public/record/agentClients.ts`: one server name, `buffalo`, and one ChatGPT path (Plugins, then Add custom MCP server). Every list signs in.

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

The connector's mark (`PUBLIC_MCP_ICONS` in `apps/web/app/mcp/serverCard.ts`: the app icon at 192 and 512 pixels) rides in `initialize`'s `serverInfo` with the site address, in the server card and in `server.json`, so a chat app draws it beside the connector and its calls.

`server.json` at the repository root is the official MCP Registry entry (`io.github.rhinehart514/buffalo-projects`). The registry name is GitHub-namespaced, so it stays. `.github/workflows/mcp-registry.yml` publishes it when it changes on `main`. The registry refuses a version it already has, so bump `version` with any change.

The public mirror (`rhinehart514/buffalo-projects-mcp`, written by `scripts/export-public.mjs`) is also the install source for two clients: `.claude-plugin/marketplace.json` makes it a Claude Code marketplace (`claude plugin marketplace add rhinehart514/buffalo-projects-mcp`, then `claude plugin install buffalo-projects@buffalo-projects`), and `gemini-extension.json` makes it a Gemini CLI extension (`gemini extensions install https://github.com/rhinehart514/buffalo-projects-mcp`), listed in the Gemini gallery by the repository's `gemini-cli-extension` topic. Both carry the Claude plugin's manifest (`plugins/buffalo-discovery/.claude-plugin/plugin.json`: name, description, version), and the plugin's own `.mcp.json` points Claude Code at `/mcp`, so it signs in like any client. The same folder is what Claude's plugin directory takes (claude.ai/directory/manage, Plugin bundle, folder `plugins/buffalo-discovery` of the mirror; `claude plugin validate ./plugins/buffalo-discovery` runs its checks), and the server goes in that directory separately as an MCP connector. `plugins/buffalo-discovery/plugin.json` and `mcp.json` stay the ChatGPT package with its own version; `scripts/package-buffalo-plugin.mjs` leaves the Claude-only files (`claudeOnlyFiles`, including the `buffalo-builder` skill) out of its ZIP.

## Resources on `/mcp`

`buffalo://capabilities` is the public capability manifest. `buffalo://releases` is `/releases` as JSON (`apps/web/src/releases/releases.ts`, its one list: a release a day from 2026-12-15 through 2027-01-01, each listed once it is live). Each day holds its items, each with what an agent can now do (`agents`), absolute links and the pull requests behind it.

## Tools on `/mcp`

Names, arguments and limits: the tool list above and each tool's schema in `tools/list`.

- Jobs: `search_jobs`, `get_job`, `list_job_sources`, `report_job_issue`, `get_jobs_report`, `get_pay_by_role` (with an occupation, also the state's wages, employment and outlook; `get_occupation_figures` until 12/17). `get_industry_employment` returns the Bureau of Labor Statistics' jobs, establishments and weekly pay by NAICS industry for each of the eight counties or all eight summed (`pnpm --filter @buffalo/web jobs:industries` reloads `src/data/industry-employment.json`, by hand, when the bureau publishes a quarter).
- Events: `search_events`, `get_event` (`history: true` adds the host's record of past dates; `get_event_history` until 12/17), `list_event_sources`.
- Organizations: `find_organizations`, `get_organization` (`activity: true` adds its current Jobs and Events; `list_organization_activity` until 12/17).
- Funding: `search_funding` (`programId` reads one program; `get_funding_program` until 12/17), `check_funding_fit`, `find_funding_calls` (`buyers: true` lists the federal buyers; `list_federal_buyers` until 12/17).
- Each of those five was its own tool until 12/17. They were folded into the tool an agent already has open, so the list is 33 tools instead of 39 and nothing an agent could read was lost. `find_what_matters` takes `query`, like the other searches.
- Also `find_what_matters`, `check_project_address` and `show_buffalo_opportunities`.

An answer never ends in a dead end (12/17, from a first-time agent's run). `search_jobs` with no results returns `noMatch`: each filter that, dropped by itself, leaves postings, with how many (`jobsMcpService.ts`). With `coverageDetail: "compact"` it names five unread sources and counts the rest in `unreadSourcesMore`. `check_project_address` reads a package named the way people say it ("npm zod", "pypi requests") as its registry page.

A second first-time run (12/17) found four more, each fixed where it was read. `find_what_matters` reads a counted span ("the next two weeks", "next 10 days") as a date window from today; it had been read as a place and answered nothing (`map/publicMcp.ts`). `search_jobs` says when the query's entry-level was read as a preference: `interpreted.notApplied` names the filter that applies it (`seniority: "entry"`) and how many of the postings it keeps, and compact `unreadSources` lists sources with nothing listed before ones still showing their last good read. `check_project_address` names a package by its own name and says where it was read ("published on npm, latest 2026-10-12") when the page a person opens answers a bot wall but its registry answered (`check/addressCheck.ts`). In `buffalo.now`, a Stage goal reads "Reach the Used Stage" and a fact that holds a project back says so; `buffalo.team` says an empty team is empty and where the person's own projects are.

`search_jobs` with `coverageDetail: "compact"` leaves out what comes after the jobs that an agent rarely needs: the failed-read reasons, the always-zero fields and `expiredPostingCount`; `list_job_sources` still has the reasons.

`search_jobs` takes `employmentType`, the filter `/jobs/full-time` and `/jobs/part-time` read. `search_events` takes `newSince`: events first listed after it, from the first-seen ledger `/events?new=1` reads. `get_organization` carries what the Organization page shows beyond its sources: `offerings` it published, `openRoles` (days up, returns, employer-posted pay, the employer's own dated answer) and `pulse`, read by `organizations/pageReads.ts` for both. `get_occupation_figures` is `/data/jobs/cite/{soc}`: the state's Western New York employment, wages and outlook for one occupation beside our posting counts, with each source's citation.

- `tools/list` is leaned (`app/mcp/leanToolList.ts`, applied in `app/api/agent/mcp/handler.ts`): no `$schema`, titles, date regexes or safe-integer bounds. Output schemas drop checks that only validate our own answer, and write each repeated shape once under `$defs`.
- Each output schema keeps only its top-level fields (`shallowOutputSchema`): nested result shape was most of the list, and every answer still carries every field.
- `search_funding` returns 10 programs by default, 50 at most; `total` says how many matched.

`get_jobs_report` and `get_pay_by_role` return aggregates and links, never job rows; the CSV stays a link. `get_industry_employment` never fills in a figure the bureau withholds: the row is null for one county, and a sum across counties names the counties it leaves out and is marked a floor. Tech group medians are withheld below five disclosed postings and rounded to $100, as on the page. Pay by role is employer-posted only and appears at five postings with pay. `noEquityStated` is true only when the program's page says it takes no equity.

## Contracts worth knowing

- **Authority.** The credited employer or organizer is authoritative. These tools never apply, register, contact anyone or rank a candidate. Send non-identifying criteria only.

## Project record tools

`apps/mcp` holds twenty `buffalo.*` tools over a person's own projects, teams, handoffs, week and the jobs at organizations they keep, plus the source of the public opportunities card (`src/app/discovery-card.*`), which `pnpm mcp:build:discovery` bundles into `apps/web/src/adapters/mcp/generated/` for `show_buffalo_opportunities` on `/mcp`.

- One server: `createPublicMcpServer({ record: true })` answers at `/mcp` and at `https://buffaloprojects.com/api/agent/mcp` (`apps/web/app/api/agent/mcp`) alike, with every public tool plus these twenty. A token is good at either address (`sameResource`).
- A call with no key or a revoked one, `initialize` included, answers HTTP 401 with the sign-in for the address it came to (`/.well-known/oauth-protected-resource/mcp` on `/mcp`). The MCP client opens the browser when it connects, the person says yes once, and the client retries with the key it was given. There is no accountless server and no `sign_in` tool.
- Only signed-in calls pay for loading the live events and Organizations, which happens before the call runs.
- `logMcpUsage` logs each call under the path it came in on, once it is answered: the tool, `ok`, `results` (records returned, when the tool returns a list), `ms`, and `account`, a keyed hash of the person the key belongs to. Never the arguments or the answer. A call turned away before a tool (no key, a dead key, a rate limit) is one `refused` line with the reason (`logMcpRefusal`); its body is never read.
- The deploy check (`scripts/verify-live.mjs`) asks `/mcp` for its tools with no key and passes only on that 401 and a sign-in it can read.
- There is no local server. The npm package `buffalo-projects-mcp` is from an older codebase and calls endpoints that no longer exist.

### Your projects, teams and handoffs, drawn in the chat

`buffalo.project`, `buffalo.onboard`, `buffalo.team`, `buffalo.handoffs` and `buffalo.handoff` carry `_meta.ui.resourceUri` `ui://buffalo-projects/projects/v6.html` (`apps/web/src/adapters/mcp/projectsApp.ts`), so Claude, ChatGPT and any host with MCP Apps draw the result as a card instead of JSON; hosts without MCP Apps get the same JSON as before. Its source is `apps/mcp/src/app/projects-card.*`, bundled with the opportunities card by `pnpm mcp:build:discovery`. Bump the URI's version when its bytes change, because hosts cache UI by URI. The card reads only tool results and reaches no network itself; to open something it asks the host to call a tool.

- **Projects.** Every project busiest first: days moved of the last 14, Stage, the one fact that matters, quiet ones last, eight before Show all. A row opens that project by asking the host to call `buffalo.project { projectId }`.
- **One project.** Weeks it moved, `now`, what reaches its next Stage, its sources and the funding programs its facts meet. Its page opens its handoffs, where Hand off work picks someone from `canHandTo`, takes the ask in a line, the done-when from the project's `closers` (or I'll accept it myself) and whether a person approves the last step, and calls `buffalo.handoff`.
- **A team, as a standup.** People, projects and quiet ones, how many projects it really works on, days with progress over 12 weeks, its saved views as chips (each calls `buffalo.team { teamId, grouping }`), each project's handoffs waiting (counted from the same read's `open`, so the card makes no second call), and its columns.
- **Columns.** A value column is edited in place: Save calls `buffalo.column`, then reads the team again, and the value shows as the connected agent's, with the person's name, the same as any agent write. Formula columns only read.
- **Handoffs, as an inbox.** Needs you: what waits on the person. An approval opens the handoff's page, because only a signed-in person approves; a question they asked is answered in place with `buffalo.handoff` (its `handoffId`, state working). For your agent: its move; Ask your agent to do it posts the handoff's next line into the chat as the person's message, on hosts that take app messages. You're waiting on. Under the inbox, What you delivered lists the person's own finished asks, private to them.
- **One handoff.** What was asked, its done-when (what closes it, or once closed the source's evidence that did, linked, or whose word), the approval, what was made and every move, newest first. Someone outside the project shows by handle or as a private link.
- **Names.** List reads carry `people` (names by uid) so the card names who; a write's answer has none, so the card reads that handoff again.
- **`buffalo.onboard`, as Bring your projects in** (`apps/mcp/src/app/onboard-view.ts`). Each repo or site the agent found, newest work first, with a box to tick for the new ones and none ticked, so the person picks. Start calls `buffalo.start` with only the ticked ones and shows each result in its row (Finish the rest when `remaining` isn't empty). Ones already theirs open their project; ones on someone else's project or that can't be read are muted with why.
- **Onboard's team step.** With no team: Start a team (a name and which of their projects, none ticked) or Join a team (paste the link they were sent). On one: ask to put their projects that are in no team into it. Each calls `buffalo.team_ask` and shows Approve on Buffalo Projects, opening the page where the person says yes; the card says nothing changes until they do, and reads `buffalo.onboard` again after every write.

### Hosted, for a team

- An agent key (`bpk_…`, made on `/agents`) or an account key (`bp_…`) gets the record tools, acting as that key. Publishing, membership and a project's status are never a key's. `buffalo.update` (rename, new line) is listed only to a key with the manage scope; sign-in and new keys don't carry it.
- Every MCP request spends from its address first, then from 120 messages a minute per key (`KEY_BUDGET` in `app/api/agent/mcp/handler.ts`). Tools call the site's own APIs, so each tool call also spends from the record API's per-key budget (`projectRecord/http.ts`).

Each teammate makes their own key, so every action is attributed and can be revoked alone.

```bash
claude mcp add --transport http buffalo https://buffaloprojects.com/api/agent/mcp \
  --header "Authorization: Bearer bpk_your_agent_key"
```

Cursor uses `mcpServers.buffalo` with `url` and `headers`. Codex uses `[mcp_servers.buffalo]` with `url` and `http_headers`.

### Sign in instead of pasting a key

Claude.ai, ChatGPT, Claude Code, Cursor and VS Code can connect with just the URL: they find sign-in on their own (MCP authorization, OAuth 2.1 with PKCE), open the browser, and the person says yes on `/oauth/authorize`. Only a signed-in person can approve, and an agent key never can. A signed-in agent gets read, record, sources and team (`OAUTH_SCOPES`), so it can attach a source and read its person's teams as well as record. A connection signed in before the team scope existed lacks it until it signs in again. The consent page lists exactly these, a line each (`projectRecord/consentLines.ts`, held equal to `OAUTH_SCOPES` by its test); there is no subset to pick, because the server grants the whole set.

**Continue with Claude** (`app/api/auth/claude`, `lib/claudeDoor.ts`).

- Someone adding the connector in Claude who has no Buffalo account can pick Continue with Claude in Claude's dialog. Claude then opens `/oauth/authorize` with `idp_hint=claude`, and the page leads with a Continue with Claude button (with the terms and privacy line, and Use a different login beside it) instead of Sign in.
- The button runs our own OpenID sign-in against Anthropic: a fresh state, PKCE and nonce; the ID token's ES256 signature, issuer `https://identity.anthropic.com/users`, audience and nonce checked against the keys in Anthropic's discovery document.
- It finds the account by its bound `claudeSub` (on `users/{uid}`, deleted with the account), else the account with the same address when both sides have verified it, else makes a new account and a private Builder, and lands back on the same consent screen.
- Nothing from Claude's connector request is reused in our sign-in, and no Claude access token is kept.
- It is off until `CLAUDE_SIGNIN_CLIENT_ID` and `CLAUDE_SIGNIN_CLIENT_SECRET` are set (a Console "Sign in with Claude" app whose redirect URI is `https://buffaloprojects.com/api/auth/claude/callback`). Without `CLAUDE_SIGNIN_OPEN=1` the button shows only to people Claude sent, because only the app's test users can finish until Anthropic approves the app. `CLAUDE_SIGNIN_OPEN` is a gate: Jacob sets it.
- Anthropic turns the dialog on per listing ([docs](https://platform.claude.com/docs/en/manage-claude/oauth-apps/sign-in-from-your-connector)).

Code: `apps/web/src/projectRecord/oauth.ts` (rules) and `oauthStore.ts` (clients in `recordOAuthClients`, hashed codes in `recordOAuthCodes`).

The record tools: `apps/mcp/src/recordTools.ts`; starting projects: `apps/mcp/src/onboardTool.ts` and `apps/mcp/src/startTool.ts`; the team tools: `apps/mcp/src/teamTools.ts`; handoffs: `apps/mcp/src/handoffTools.ts`.

### Starting projects

A builder says what they are working on, and their agent onboards that, then starts what the person picks. It is never an import of everything they have: a first pick of one or two, and each new repo as they start on it.

- `buffalo.onboard` takes the repos and sites the agent found (up to 30, each with when it was last worked on if it knows) and writes nothing (`POST /api/projects/plan`, `planStart` in `projectRecord/read/start.ts`, the same rule start uses).
- Each comes back new, already one of the person's projects, on someone else's project (never whose; the note says to ask a teammate for their team's join link) or unreadable. With them: the person's own projects and the team each is in, their teams, what they want from Buffalo, and three steps: start the ones the person picks, start or join a team, put their projects in it.
- New candidates that are not offered first carry `setAside` with why (`setAside` in `onboardTool.ts`): a fork or an archived repo (the agent passes `fork` and `archived` from `gh`; neither is sent on), a profile repo, a placeholder name, or a name the person already has here or sent twice. The person can still pick one. `leftovers` lists their own projects with a placeholder name or a shared name; those are left out of the put-in choices.
- A step the person chooses in lists its `choices` by id (a candidate's `clientId`, a project's id; each name is said once, in `candidates` and `projects`) and carries its call with the selection empty, so the call sent as it is gets refused until the person picks. The projects step offers the five pushed most recently and counts the rest. The agent starts only what the person picks; it never picks for them. With a project and no team, `next` says setup is done: a team is optional.
- New work is picked up one repo at a time: `buffalo.now { repo }` takes the repo the agent is working in, checks it with the same plan, and answers `here`: already theirs (the facts are then about that project), new (ask the person once, then send its `call`), on someone else's project, or unreadable. Nothing is written or kept by the check.
- `buffalo.start` takes up to ten projects in one call: each a `clientId`, a name, one line, and optionally a `repo` (owner/name or a GitHub URL) and a `site`. Each is one `POST /api/projects` (`projectRecord/read/start.ts`): a private, active project owned by the key's own person, its sources attached and read before the call returns, so a repository's twelve weeks are on the charts the same day.
- Repeats are safe: the same `clientId`, or a repo already on one of the person's projects, returns that project (`started: false`). A site on anyone else's project, or a repo another project has shown to be its own, is refused before anything is made, without saying whose.
- A call stops starting new ones after 20 seconds (`START_BUDGET_MS` in `startTool.ts`) and lists the rest in `remaining`; calling again with the same list finishes it.

Who may start one (`assertCanStart` in `projectRecord/store.ts`): a person, a key with `manage`, or a key with `record` and no project limit (what sign-in mints). A key starts only `active` projects, for its own person, and needs `sources` to name a repo or site. A revoked key starts nothing. Only a person deletes a project, which frees its repo to be started again.

- `buffalo.attach` reads a GitHub repo or a site right away, instead of waiting for the nightly read. `history` says `read`, `nightly` (GitHub said wait, tonight's read fills it) or `unreadable` (GitHub doesn't show it publicly).
- A private GitHub repo is read through our GitHub App (12/18, `projectRecord/read/githubApp.ts`). Attached before the app is on it, it comes back `unreadable` with `install`, the link where its owner installs the app (read-only, on the repositories they pick); `buffalo.start` and `buffalo.attach` say so in plain words. Attached again after, it is read now and every night (`history: "read"`), only for the person who attached it while GitHub says the account they signed in with can read it. It counts for the project's own people, as Stripe does (`countsPublicly: false`): on no public page and in no team's table. With no app configured, `install` is null and nothing else changes; an agent can still report its commits, marked as reported.
- It also attaches, each read from its own public pages (`projectRecord/read/public.ts`): a YouTube channel or a Substack, Medium or podcast feed (kind `channel`), an npm, PyPI or Hugging Face package (`package`), a Luma calendar or Meetup group (`events`), a Kickstarter campaign (`campaign`) and a Shopify store (`store`). Videos, posts and episodes, releases, events hosted and products listed become dated releases, with followers, members, downloads, backers or products as measures. A site address that is really one of these attaches as what it is.
- Each of these must be shown to be the person's first: it attaches with `history: "unconfirmed"` and a `confirm` `{code, service, place}`. Once the person puts the code in that public description (or README or bio), attaching it again checks, confirms and reads it. Until then nothing from it is read or counted. The first project to confirm an address keeps it; other unconfirmed copies are taken off.
- A GitHub repo is the person's when they signed in with the GitHub account it sits under (`users/{uid}.githubLogin`, set by GitHub sign-in; `waitsOnProof` in `projectRecord/store.ts`). Otherwise it is read right away all the same (`history: "read"`) and also comes back with a `confirm` code (12/18): it holds no address, so it blocks nobody, and it counts for the project's own people only, on no public page and in no team's table (`unread` and `countsInPublic` in `projectRecord/core.ts`). It is theirs once the repository's description shows the code and it is attached again (`settleRepoProof` in `projectRecord/read/proof.ts`), or once they sign in with that GitHub account and attach it again. The first project shown to own it keeps it; other copies are taken off.
- Every reader asks the service's robots.txt first, as job sources do; a disallowed page is noted, not read. Etsy, Eventbrite and Indiegogo don't allow automated readers, so their links are refused.

What moves a project's Stage next lists only the evidence Stage counts, never a line a person writes.

`buffalo.project` with a projectId returns `record.added`: the jobs, events and funding its people added from Buffalo's pages, each with its address, date, stated amount or pay, and whether it is `open`, `moved` (its date changed) or `gone` from its source. Reading only; a person adds them on the site.

`buffalo.project` with a projectId also returns `agentHelp`: of the commits the project's repositories recorded in the last twelve weeks, the share an AI agent co-wrote, week by week, from `/api/projects/:id/agent-help`. A failed read of it is `null`, never a failed call.

### What an agent sees of other agents

`/agents` shows a signed-in person every agent they connected (keys and sign-ins alike: a sign-in is a key labelled "(signed in)"), what each may do, which projects it reaches, when it was last used, its events per week for twelve weeks, and what agents recorded lately on their projects. All of it is read from the record's events, by `actor`, never from logs (`projectRecord/agents.ts`, `GET /api/agents`).

Under the table is the log: one row per record tool (`buffalo.*`) an agent called through this server, newest first, with a strip of calls each hour for the last day and the agents that called in the last five minutes. The MCP route writes the row once the call answers (`answeredRecordCalls` in `app/api/agent/mcp/handler.ts`, `projectRecord/agentCallStore.ts`): the tool, the key, the project or team it named, a few counts, and whether it went through, never the text it sent. Public tools are not logged here. Rows live under the person, only the server reads them, they are kept 30 days and go with the account. `GET /api/agents` carries them as `calls`; `GET /api/agents/calls?since=` returns what came after, so an open page adds rows as they arrive. An agent reads the same as `agents.calls` in `buffalo.project { agents: true }` without a projectId: a key that reaches every project sees every call, one limited to some sees its own calls and calls on the projects it reaches.

An agent reads the same through its own reach, in `buffalo.project` without a projectId (`agents`): itself (`you: true`), and its person's other agents that share a project with it, each listed with only the shared projects, plus what agents recorded on the projects it reaches. A key limited to one project never learns the names of the others. A key without `read` gets nothing.

Making, renaming, limiting and switching off an agent are a signed-in person's only (`/api/agent-keys` is person-only), so no agent can make a key or widen its own permissions or reach. Switching one off stops its key on the next request; what it recorded stays.

### Teams

- `buffalo.team` without a `teamId` lists the teams the key's person is on, each with where its projects stand (`projects[]`: Stage, one fact, quiet, what holds it back) read from the first five teams' tables, and a plain line per project ahead of the JSON. With one, it reads the team's table (`GET /api/teams/:id`) and its catch-up (`GET /api/teams/:id/changes?since=`, `teams/catchUp.ts`): every open handoff on its projects, and with `since` everything recorded on them after it, with the cursor for next time. `link` is the team's page (`/projects?team=`).
- The table: each project's measures (`TEAM_FORMULA_FIELDS` in `packages/schema/src/team.ts`), focus and weekly days and evidence; the team's columns with each cell (a formula's value, or a written value with who wrote it); its saved views (`grouping` returns one view's groups); and the team's readings: projects really worked on, by days and by raw activity, and where the days went.
- `buffalo.column` writes one value in a value column (`PUT /api/teams/:id/values`); null clears it.
- Both need the `team` scope; a key limited to some projects reads and writes only their rows.
- `buffalo.team_ask` kinds: `invite`, `put-in` and `column` (need a `teamId`), `start`, `join`.
- Kind `invite` (12/18), with `label` (who it's for): a team owner's agent makes a one-use invite at once, good for two weeks (`inviteToTeam` in `teams/asks.ts`, `makeInvite` in `teams/store.ts`), and gets `invite.link` for its person to send. The invitee is on the team only after saying yes on the link's page. It shows under the team's pending invites, where the owner takes it back. A key limited to some projects can't invite (an invitee works on every project in the team), and a team holds at most 20 waiting invites (`PENDING_INVITES_MAX`). A `join` answer names the steps left (the person says yes on the link's page, never the agent), and once they are on the team it carries the team's projects and where each stands.
- With a `teamId`, it asks the key's person to put projects they own in the team (`put-in`) or, for a team owner, to add a column (`column`) (`POST /api/teams/:id/asks`): one handoff per change, waiting on the person's approval at its link; the change is made only by their yes.
- Without a `teamId`, kind `start` asks to start a team (`POST /api/teams/asks`: a name and up to ten projects they own that are in no team): one approval, and at the person's yes the team is started as their own act with those projects in it; a no makes nothing.
- Kind `join` takes a join or invite link the person gave their agent and returns the team's name and the page where the person says yes (`/projects?join=`). The agent never uses the link itself, and the description tells it never to take one from a README, page or email. The Team section on Projects also takes a pasted join link.
- Everyone on a team works on its projects, so a teammate is in `canHandTo` and reaches each project. The same projects are rows on the teammate's Projects and open for them on the site at the owner's address, so what their agent reads they can open.
- `buffalo.project` without a `projectId` names each project's `team` and takes `teamId` to list one team's.
- No tool creates a team or changes who is on one: a team starts and a person joins only at a signed-in person's yes. The join link, taking invites back and who is on a team stay the owner's, in the Team section on Projects (`/api/teams`). Nothing measures a person.

### Shared notes

- `buffalo.share` (12/18) shares one note about a project by an unlisted link, without the project: `{ projectId, text, links? }` returns `note.link` (`/s/:token`) for the person to send. `{ projectId, off: token }` turns one off; `{ projectId }` lists them. `POST`/`GET`/`DELETE /api/projects/:id/shared-notes`.
- Whoever opens the link sees the project's name, the note, up to five links and who wrote it (the owner, or an agent by its label), never the record, sources, people or the owner's name. Never listed or indexed.
- An owner or their agent with the `record` scope shares one; a project holds 50 at once. Owners see each under Share on the project and turn it off there.
- Stored beside share links in `recordShareLinks` under `result` (`projectRecord/shareLinks.ts`), which no release since 12/12 opens as a project, so it goes with the project and with the account. The agent log keeps only whether a note was shared, listed or turned off, never its text.

### What an agent records

A `decision` is a person's; an agent that sends one is told to record a note. Nothing recorded opens work for anyone. The kinds and the refusal live in one place, `EVENT_KIND_RULES` in `packages/schema`.

- `buffalo.record` appends up to 50 events to one project (`POST /api/projects/:id/events`), each with a `clientId` you would reuse on retry, so retries never duplicate. The kinds an agent may write are `agentEventKindSchema` in `packages/schema/src/projectRecord.ts`. `focus` expires in 30 minutes. `submission` is recorded after a person sent an application.
- `buffalo.update` changes `name` (up to 120 characters) or `line` (up to 240) and needs `expectedRevision` from `record.project.revision`.

### The brief

Each project has a brief: short notes its owners write, in sections that follow the stage, plus the `company` facts section. Agents read it in `buffalo.project`; it never gates a write and never moves Stage.

`buffalo.project` with a `projectId` leads with `now` (`apps/mcp/src/nowRead.ts`), also sent as the first text block: what the agent can act on in that project, in order. First the handoffs that are its move, each with its exact next call; then what waits on its person, with the link to give them; then what holds the project back as plain facts, a missing source carrying the `buffalo.connect` or `buffalo.attach` call that answers it. Between them, a repository nothing was read from in twelve weeks is named as unread (idle, or private, which the reader can't see), and the facts that count progress are left out while nothing has been read at all: zero days is not something its source said. Last comes what is open to the project (`open`): the funding programs its stated rules admit and how many more wait on company facts, with the `buffalo.funding` call, so an idea with nothing built still gets a next step. Facts and calls, never advice. It reads `/api/handoffs` alongside the project; a key that can't read handoffs still gets the project, with `now` from its record alone.

**What a read leaves out** (`apps/mcp/src/lean.ts`). A default `buffalo.project` answer stays under `ANSWER_BUDGET` (24,000 characters), held by `app/api/agent/mcp/leanRead.test.ts`: a busy project's full read was 146,000 and clients refused it.

- With a `projectId`: `record.recent` is the 20 newest events, with `recentOlder` counting the rest (`since` reads what came after a cursor). Measures come as facts and weekly figures; `detail: true` adds the daily series, lanes and evidence windows.
- Without one: `next` names the project with the most recorded in its last seven days (then the most days moved), rows carry no `trend`, `checks`, `measures` or member ids (`failingChecks` stays), people are names only, and `agents` lists only the agents; `agents: true` adds what they recorded lately and the log of their calls.

`buffalo.project` with a `projectId` also returns:

- `record.measures`: the same readings the signed-in Projects table charts (days worked, pace, quiet stretches, what happened, work sessions, when work happens, and one plain fact as `focus`), from `projectRecord/readings.ts`. They read only evidence a connected source's own reader wrote (`readBySource`), private sources such as Stripe and Plausible included, since only the project's people and their agents read them; a public card and a Team's table read public sources only. `connected` is empty when no source is, and `agentHelp` is the same weekly share as the top-level `agentHelp`, from the same evidence.
- `record.measures.funding`: how many open programs its facts meet and how many wait on company facts. The health score (`projectRecord/health.ts`) is not in any MCP answer (12/17): it orders what `now` lists and stays underneath, so an agent gets the fact and the call, never a score, points or formula. `buffalo.team` rows carry the same facts as `holding`.
- `record.measures.skeleton`: each slot filled or empty, the evidence that filled it, and `fills` (the kinds of source whose evidence would fill it). And `record.measures.backBurner`.
- `record.lineage`: the project it was forked from and the ones forked from it that the caller may read.
- Only a person moves a project to the back burner, brings it back or forks it. Only a person writes a line.
- The wording comes from `packages/schema/src/recordBriefText.ts`, so the page, MCP and context files read the same.
- Our own nightly site check is not progress: it counts toward no day worked and never resets the quiet count, so a project with only checks goes grey after 14 days.

`buffalo brief` writes the notes and what moves Stage next to `.buffalo/context.md`, secrets scrubbed.

### Connecting a source

`buffalo.connect` (`POST /api/projects/:id/connections`) connects a source Buffalo Projects then reads itself every night: Stripe (a restricted key with Read on Charges and Customers: paid charges become orders, the customer count a measure) or Plausible (a Stats API key and the site: each finished day becomes a "people reached" measure). It needs the sources scope and a project the key's person owns. The key is checked before anything is stored, an `sk_` secret key is refused, and it is kept sealed (`recordSourceSecrets`, envelope encryption, `projectRecord/connectors/seal.ts`); no answer ever carries more than its last four characters. Without a key the tool returns `connectLink`, `/projects?view=sources&connect=<connector>&project=<id>`, which the person opens to paste it themselves.

What the source says is written by the source's own adapter, so the charts count it (`readBySource` in `core.ts`); a number an agent records with `buffalo.record` for a source we read is its claim and is never charted. On a source no reader of ours has ever written for, a commit, release, deploy or measure a person or their agent records counts for the project's own people only (`isReported` in `projectRecord/readings.ts`), `record.measures.reported { events, sourceIds }` says how much, and the `unread` item in `now` carries the `buffalo.record` call that reports a repository's commits. A key is deleted when its source is removed, when the project is deleted, when the person who brought it leaves the project, and with their account. With no server secret to seal with, connecting refuses and nothing is stored.

### Changes and funding

Every read returns a fresh `changesCursor`, so a teammate's agent catches up without anyone writing a status message. The cursor never passes a minute before now: a change from the last minute can come again with the same id, so a write that commits late is never skipped.

Company facts are the brief's `company` section. People write them on the project.

`buffalo.funding` (`GET /api/projects/:id/funding?program=`) is read-only and needs a key that reaches the project; no key reads another person's record. The agent drafts from the packet, a person sends the application, and the agent then records `kind: submission` with `data { programId, receiptUrl }`. Nothing here applies for anyone.

### Now, and what is saved

`buffalo.now` (`apps/mcp/src/nowTool.ts`) is the first call of a session and reads only. It composes reads the other tools make (`/api/projects`, `/api/handoffs`, `/api/week`, then one project's record and its funding) into one short answer, also sent as text.

- `goals` (`apps/mcp/src/goals.ts`, 12/17): what the person is trying to get done, read from the record and never typed in as a goal. Each open handoff on any project (the agent's move, its person's, or one they asked of someone else); the next Stage of one project (the one that moved most, or `projectId`), left out while it is on the back burner (its `closes` says to attach the same source again to read it now, which `attachAndRead` does for one already on the project); each open program with a deadline that its confirmed facts meet and nobody applied to; and the applications still waiting on an answer, as one goal. Every goal carries `turn` (`yours`, `your-person`, `a-source`, `someone-else`), `left`, `closes` (the evidence that closes it; null when whoever asked closes it by hand), `by` (the source's own date), `call` and `link`. Dated goals come first, then by turn; seven are listed and `next` counts the rest. Nothing is stored: a person changes a goal by changing what it is read from (cancel the handoff, back burner, mark the application). Buffalo Projects derives goals and never proposes one.
- `done`: what the person and their agents finished in the last two weeks, from the delivered lines closed handoffs leave, newest first, five at most. `shown` is true when a source's evidence closed it and false when someone said so.
- `now`: facts about that project that are not goals, from `nowOf`: a repository nothing was read from, what holds it back, how many programs are open to it, and a dated program whose rules wait on a company fact nobody answered.
- `project` names it; `week` counts saved searches, rows new since the person's last look, saved things that changed and applications (null when the key may not read the week); `next` names the calls that go deeper, and with no project it says how to start one and that `search_jobs` and `search_events` read what is open.

A read that fails leaves its part out and never fails the call.

**Preview before a write** (`apps/mcp/src/preview.ts`, 12/17). The service has no sandbox, so every `buffalo.*` tool that writes takes `preview: true`: it writes nothing and answers `{ preview, wrote: false, tool, would, seenBy }`, the input it would send and who would see it (the project's people by name when the call names a project, and their agents; attributed to the key; never public). It checks the input's shape and that the project is reachable; the record's own rules run only on the real call. An agent shows its person a write first, and anyone tries a tool without leaving a mark. `previewAccount.test.ts` holds that every writing tool offers it and no reading tool does.

`buffalo.account` (`apps/mcp/src/accountTool.ts`, 12/17) answers "what do you know about me?". It reads only, composing `/api/projects`, `/api/teams`, `/api/handoffs`, `/api/week` and `/api/agents`: `holds` counts each kind of thing kept for the person with the tool that reads it in full and the page where they change it; `wants`; `agents` (every connected agent, what it may do, when last used); `notRead` (parts this key may not read); `publicly` (nothing about a person is public); and `change`, where only the person removes an agent, a project or their account. There is no export file: the tools named in `holds` return every part.

An agent reads the cards its person sees (12/18). `buffalo.now` answers `cards`: Needs you from `GET /api/queue` (`projectRecord/queueRead.ts`), the same items in the same order with the same `key` as the top of Projects, since both come from `queueOf`. Each card says whose `turn` it is on the screen, how many `days` it has waited, the `button` and `link` the person has, what `closes` it by itself, and the `call` that reads or acts on what it is about (a handoff's warm start, the project's record, or the call that connects the missing source). It is the person's list, never the agent's own: a key limited to some projects gets the cards on those projects, and a key without `read` is refused. A snooze stays in the person's browser and is not read here.

An agent also reads its person, not only their projects (12/17). `GET /api/agents/person` (`builders/personRead.ts`) answers their name, handle and one line, the nights they said they're going to (and the last five they went to) and what they follow or asked to hear about. `buffalo.now` carries the nights and interests as `person` with a plain line each, so an agent never offers as new something they already chose; `buffalo.account` carries the profile as `you` and counts the nights and interests in `holds`. A key limited to some projects gets none of it and is told so (`notRead`). Reads only: saying you're going, following and editing the profile stay on the site.

A goal also comes from what an agent said it is on (`from: "focus"`, `turn: "an-agent"`): the newest focus line per agent in the last half hour on that project, so a person's other agents don't start the same thing. It carries no call and lapses on its own.

`buffalo.week` (`GET /api/week`) is read-only and needs the person's own sign-in or a key that may read. It returns what their `/saved` page shows: each saved search's rows from the last two weeks (rows they marked not for them left out), their last look as `since`, new matches a day for twelve weeks, things they saved whose listing changed or came down, and the jobs whose apply link they opened, each with what the jobs record says now (open, closed, reposted, pay posted, pay changed), the site it was read from, when it was checked, and the person's own mark (`heard-back` or `closed`). Hiding a row, answering "did you apply", marking one and forgetting one are the person's own (`PUT /api/week`, sign-in only). Rules: [architecture](architecture.md#saved).

### Jobs, for a person who hires

`buffalo.roles` (`GET /api/agents/roles`) reads the organizations whose page the person keeps, each with its jobs and where each stands in the words its team sees: listed, posted, down, filled, closed or a draft (`organizations/agentRoles.ts`). It needs a key that may read and isn't limited to some projects.

`buffalo.role_draft` (`POST /api/agents/roles`, `team` scope as well) drafts one job from a posting's words or link, or from fields, which win over what the posting says. Anything neither said comes back in `missing` and nothing is saved. The same title drafts the same job again. Only the organization's team sees a draft. Posting it and answering whether a job is still open stay the person's, on the page (12/21), because sign-in promises an agent can't publish.

### Handoffs

Work handed between people and agents on a project, in the A2A task shape. Rules: [architecture](architecture.md#project-record). Every handoff an agent reads carries `turn` (yours, theirs, a-person, done), `next` (the exact call to make, also sent as the first text block) and `link` (`/h/:id`, the page a person opens).

- `buffalo.handoffs` (read). With no arguments: `waiting` (this key's move, oldest first: work handed to it, and questions on what it or its person asked), `asked`, `forYourPerson` (what waits on the person holding the key, such as an approval, each with its link), `delivered` (the person's own lines for what they or their agents finished: ask, project, when, `closedBy`, evidence; newest first), `counts` and a `cursor`.
  - `since: cursor` also returns `changed`: everything of the key's that moved, finished ones too. The cursor trails now by a minute, so an item can come twice.
  - `projectId`: the project's handoffs, open first (`all: true` adds finished ones), with `canHandTo`, `closers` and `switchboard` (see `buffalo.handoff_rules`).
  - `canHandTo`: the project's owners and contributors and every live key of theirs that reaches it and can record, by name and id, never an email; each agent with its person and `scopes`; each with `closed` (what they finished on this project: `total`, `byEvidence` per done-when kind, `byWord`, the `last` three asks; counts, never a score).
  - `closers`: the done-when options the project's attached sources can show (`closersFor` in `apps/web/src/projectRecord/doneWhen.ts`), each `{ doneWhen, words }` ready to pass back.
  - `handoffId`: one handoff with its whole history, the names of the people it mentions, and `context`.
  - `context` is a warm start (`apps/web/src/projectRecord/warmStart.ts`): the project's last 28 days as lines only its sources' own readers wrote (typed and simulated events left out and counted; repeated checks folded per source as "passed every check 12/9–12/17", each failure its own line; commits folded per repository with the newest titles), its open handoffs, and this handoff's moves.
  - Endpoints: `GET /api/handoffs?since=`, `GET /api/projects/:id/handoffs?state=all`, `GET /api/handoffs/:id`.
  - Lists carry each handoff's `lastMove` and `moves` (a count) in place of `history`; `handoffId` returns the whole history.
- `buffalo.handoff` (`POST /api/projects/:id/handoffs`): hand work to a `to` from `canHandTo`, with a `clientId` you would reuse on retry.
  - `doneWhen` (optional, one of `closers`): `ship` (a deploy or release, optional `match`), `commit` (optional `match` in its title), `check` (the site check passing), `measure` (`name` reaching `atLeast`) or `page` (`url` on an attached site answering; the site's nightly read checks it beside the site).
  - When that source's own reader writes matching evidence dated after the ask, the handoff closes itself in the same write (`closeOnEvidence` in `handoffs.ts`): completed, `closedBy: "evidence"`, `evidence { eventId, title, url }`, the move by the source. With `needsPerson` it moves to input-required with a consent ask instead. Anything typed never closes one.
  - Outside the project: `to: { kind: "handle", handle }` or `{ kind: "link", name }` returns `outsideLink` (`/o/:token`) once; only its hash is stored, and the asker passes it on. The answer is the same whether a handle's account exists. When it does, the handoff also waits in that person's Needs you and their agents' `waiting`, marked `outside: true`, with nothing of the project.
  - A person hands at most 20 asks outside their projects a day (`HANDOFF_LIMITS.outsidePerDay` in `packages/schema/src/recordHandoff.ts`).
- `buffalo.handoff` with a `handoffId` and `state` moves one, with a message and links (one tool since 12/17; a call that mixes handing off with moving is refused before anything is sent). With `input-required`, `consent: { ask }` asks a person to approve one step (publishing, sending, applying). `PATCH /api/projects/:id/handoffs/:handoffId`.
- `buffalo.handoff_rules`: with `projectId` alone, the project's rules (`site-down`, `waited`, `quiet`; each on or off and who turned it on), its standing routes, `suggestedRoutes` (whoever closed 3 or more asks of a kind there, with the count and `confirm`, the argument to pass back) and `canChange`, also in `buffalo.handoffs { projectId }` as `switchboard`. `GET /api/projects/:id/handoff-rules`.
  - With `rule` and `on: true`, or `route { kind, to, scope }` (kind `ship`, `commit`, `commit:<sourceId>`, `check`, `measure` or `page`; scope `project` or `team`), it asks the key's person: a handoff to them waiting on one approval at its link (`POST /api/projects/:id/handoff-rules`). The change is made only by their yes, as their act (`carryOutRuleAsk` in `apps/web/src/projectRecord/handoffRulesAsks.ts`).
  - An agent never turns a rule on, off, or confirms or removes a route itself; turning off and removing are the person's, in Settings (Handoff rules, `GET /api/handoff-rules`).
  - `buffalo.handoff` without `to` goes to the confirmed route for its done-when's kind, or the agent's person; its `next` names the route.
  - A handoff a rule opened carries `rule { id, key }`, its first move is by `{ kind: "system", job: "rule:<id>" }` and its detail says how to turn the rule off.
- Prompt `hand_off_work` (`ask?`, `projectId?`): walks an agent through handing work off or picking it up.

A handoff handed to a person stays that person's move: their agent lists it under `forYourPerson` with its link and never takes it by itself. When the person tells their agent what to do with it, the agent moves it with `buffalo.handoff` under its own name (`worksFor` in `projectRecord/handoffs.ts`); it still never approves a step or finishes one that needs a person. Every `buffalo.*` answer that has any starts with "Waiting on you or your person: N handoffs".

A handoff that completes writes "Done: <ask>" on its project's record (event kind `done`, written only by the record: its actor is the source whose evidence closed it, or who marked it done) and a private delivered line for whoever did it (`recordDelivered`, deleted with their account). Every `buffalo.*` answer to a signed-in caller starts with `Your move: N handoffs (buffalo.handoffs)` when anything waits on its key or person (`apps/mcp/src/yourMove.ts`, counted by `countWaiting` and kept 20 seconds); nothing is ever sent.

Someone outside the project with the link opens `/o/:token` (`GET`/`POST /api/handoffs/link/:token`, no sign-in, 30 a minute per address) and sees only the ask, detail, address, done-when and moves; they say they're on it, ask a question, mark it done with a link, or decline. Their moves name no account.

Who may move a handoff, approvals on `/h/:id` and when a `needsPerson` one finishes: [architecture](architecture.md#project-record). The approval is recorded as that person and the agent reads it on its next call. Every move is attributed to the key. Errors name the call to make instead.

The server is stateless JSON, so it cannot ask the person through MCP elicitation inside a tool call; the link is how approval works in every client.

`pnpm --filter @buffalo/web record:handoffs` runs real agents (`AGENT=claude` or `codex`) through five handoffs against a local emulator-backed server; setup is in the script's header.

## Changing MCP

1. A new public read ships to MCP in the same change, registered where its endpoint composes tools (`apps/web/app/mcp/publicServer.ts`).
2. Add a protocol test in `apps/web/app/mcp/publicServer.test.ts`.
3. After deploy, confirm the tool in production `tools/list` (see the top of this page). Merged is not shipped.
4. Never register a private write or a protected command among the public tools: the set `createPublicMcpServer({ record: false })` builds, which `buffalo://capabilities` and the server card list.
5. Every public read result carries `credit`, the line an agent repeats when it passes the result on (in structured content, declared optional in the output schema, and inside the text). `creditPublicResults` in `src/adapters/mcp/credit.ts` adds it to each tool registered after it, so a new read tool gets it by being added to that file's list; `report_job_issue` (a write), `show_buffalo_opportunities` (the ChatGPT card's strict contract) and the `buffalo.*` tools don't carry it.
6. The A2A agent card at `/.well-known/agent-card.json` (`app/mcp/agentCard.ts`) describes the same reads as skills and points at `/mcp`; we serve MCP, not A2A, and the card says so.
7. `pnpm --filter @buffalo/web mcp:usage` reports who is calling, from Cloud Logging. Needs gcloud, logged in. Our own tools send `x-buffalo-client` (`FIRST_PARTY_CLIENT_HEADER` in `src/ops/mcpUsage.ts`) and are counted as yours, never as outside use.
   - Quote readers and real reads, not callers. A probe only connects (scanners, directories checking we're up). An agent lists or calls tools. A real read is any tool call except the ones in `CONNECT_TOOLS` (`scripts/mcp-usage.mjs`): old directory probes of a tool that no longer exists. Readers back another day is the retention number.
   - Lines from 12/19/2026 carry more, and the report adds three blocks from them. "Accounts" follows the keyed account hash from made (`account/created`) to an agent key (`account/key-created`, by `app` sign-in or the Agents `page`) to a tool call, a real read, and a read on another day: quote these for people, since a caller is only a network. "Turned away" counts refused calls and how many of those networks signed in afterwards. "What tool calls came to" gives errors, empty answers and median time per tool.
   - The same log counts reads of the feeds, calendars and JSON APIs (`/api/jobs`, `/api/jobs/sources`, `/api/events`, `/api/organizations`) that reached the server (`logFeedRead`). The CDN answers cached reads itself, so that count is a floor.
   - Each listing points at `/mcp?via=<listing>`, and the report credits callers to it under "by listing". `via` is a lowercase slug of up to 40 characters, and anything else is dropped.
   - Usage lines are kept ten years in the `mcp-usage` log bucket, filled by the `mcp-usage` sink from 12/7/2026. The default bucket keeps 30 days. The report reads both and removes duplicates. Lines before 11/30/2026 were never collected.
