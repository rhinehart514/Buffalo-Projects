# Buffalo Projects MCP

Mainly for a person's own work: signed in, an agent reaches their projects, teams, handoffs, saved searches and account ([record tools](#project-record-tools)). It is the live service with no test mode or sandbox, and the instructions every connection gets say so (`LIVE_SERVICE` in `apps/mcp/src/servers.ts`): an agent writes only what its person asked for, never a project, record, handoff or report to try a tool out. Every call needs a free Buffalo Projects account (12/15): without a live key, `/mcp` answers 401 with its sign-in, so an MCP client opens the browser as soon as it is added. Beside a person's own tools, it reads the Buffalo and Western New York record: jobs, events, organizations, funding and project checks. Nothing about a builder is public (12/8), so there are no builder reads; `check_project_address` reads anything someone makes by its address: a site, a repository, or a channel, feed, package, store, campaign or events page through the same readers a kept Project uses. A page on someone else's platform reports only what the page showed, never the platform's certificate or sitemap. Every public tool reads, except `report_job_issue`, which files a note for maintainers. Every result carries its source and check time.

The tool list is `PUBLIC_MCP_TOOLS` in `apps/web/app/mcp/serverCard.ts`, checked against `tools/list` by `apps/web/app/mcp/publicServer.test.ts`; production `tools/list`, called with an agent key from `/agents`, is what's live. A tool isn't live until it's merged, deployed and listed by `tools/list`.

## Endpoints

| Endpoint                                        | Use                                                                                                                                        | Auth                                        |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| `https://buffaloprojects.com/mcp`               | The one server: a person's own Projects, teams, handoffs and week, plus Organizations, Jobs, reports, Events, funding, address checks      | OAuth sign-in or a key, on every call       |
| `GET /api/events`                               | `search_events` over HTTP: one function (`searchAgentEvents` in `events/mcp.ts`) answers both, so filters and output never differ        | None                                        |
| `/api/jobs/mcp`, `/api/events/mcp`              | Retired 12/10. Every method answers 308 to `/mcp`, so saved clients keep working                                                           | None                                        |
| `https://buffaloprojects.com/api/agent/mcp`     | Every public tool plus a builder's own Projects ([record tools](#project-record-tools)); `/mcp` answers the same to a key | OAuth sign-in or a key                      |
| `apps/cli`                                      | The `buffalo` command: a builder's own Projects, run locally                                                                               | Local, owner-authorized                     |
| `buffalo-projects-tools` (separate public repo) | Job-application helper with local candidate state                                                                                          | Local; not this transport                   |

## Connect

Use a client's remote Streamable HTTP option. Not stdio, not SSE.

Every setup list on the site (`/developers`, `/chatgpt`, Agents) renders from `agentClients` in `apps/web/src/profile/public/record/agentClients.ts`: one server name, `buffalo`, and one ChatGPT path (Plugins, then Add custom MCP server). Every list signs in; `/chatgpt` gives everyone `/mcp`.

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

`server.json` at the repository root is the official MCP Registry entry (`io.github.rhinehart514/buffalo-projects`). The registry name is GitHub-namespaced, so it stays. `.github/workflows/mcp-registry.yml` publishes it when it changes on `main`. The registry refuses a version it already has, so bump `version` with any change.

The public mirror (`rhinehart514/buffalo-projects-mcp`, written by `scripts/export-public.mjs`) is also the install source for two clients: `.claude-plugin/marketplace.json` makes it a Claude Code marketplace (`claude plugin marketplace add rhinehart514/buffalo-projects-mcp`, then `claude plugin install buffalo-projects@buffalo-projects`), and `gemini-extension.json` makes it a Gemini CLI extension (`gemini extensions install https://github.com/rhinehart514/buffalo-projects-mcp`), listed in the Gemini gallery by the repository's `gemini-cli-extension` topic. Both carry `plugins/buffalo-discovery`'s description and version and point at `/mcp`, so they sign in like any client.

## Resources on `/mcp`

`buffalo://capabilities` is the public capability manifest. `buffalo://releases` is the release log at `/releases` (one release a day from Dec 15, 2026 to Jan 1, 2027, each listed once it is live) as JSON: each day holds its items, each with what an agent can now do (`agents`), absolute links and the pull requests behind it; `apps/web/src/releases/releases.ts` is its one list.

## Tools on `/mcp`

Names, arguments and limits: the tool list above and each tool's schema in `tools/list`.

`coverageDetail: "compact"` on `search_jobs` trims what comes after the jobs. On a 3-job search the failed-read reasons alone were 8.8K characters, more than the jobs.

`search_jobs` takes `employmentType`, the filter `/jobs/full-time` and `/jobs/part-time` read. `search_events` takes `newSince`: events first listed after it, from the first-seen ledger `/new-this-week` reads. `get_organization` carries what the Organization page shows beyond its sources: `offerings` it published, `openRoles` (days up, returns, employer-posted pay, the employer's own dated answer) and `pulse`, read by `organizations/pageReads.ts` for both. `get_occupation_figures` is `/data/jobs/cite/{soc}`: the state's Western New York employment, wages and outlook for one occupation beside our posting counts, with each source's citation.

`tools/list` is leaned on `/mcp` and on a keyed call alike (`app/mcp/leanToolList.ts`): no `$schema`, titles, date regexes or safe-integer bounds; output schemas drop checks that only validate our own answer and write each repeated shape once under `$defs`. On 12/15 that took the keyed list from 202 KB to 159 KB and the public one from 153 KB to 137 KB, with `get_occupation_figures` and the Organization fields added. Each output schema then keeps only its top-level fields (`shallowOutputSchema`): nested result shape was most of the list, and every answer still carries every field. `search_funding` returns 10 programs by default; `total` says how many matched.

`get_jobs_report` and `get_pay_by_role` return aggregates and links, never job rows; the CSV stays a link. Tech group medians are withheld below five disclosed postings and rounded to $100, as on the page. Pay by role is employer-posted only and appears at five postings with pay. `noEquityStated` is true only when the program's page says it takes no equity.

## Contracts worth knowing

- **Authority.** The credited employer or organizer is authoritative. These tools never apply, register, contact anyone or rank a candidate. Send non-identifying criteria only.

## Project record tools

`apps/mcp` holds fifteen tools over a person's own projects, teams, handoffs and week, plus the source of the public opportunities card (`src/app/discovery-card.*`), which `pnpm mcp:build:discovery` bundles into `apps/web/src/adapters/mcp/generated/` for `show_buffalo_opportunities` on `/mcp`. There is one server (12/14): a caller with a key or a sign-in gets every public tool and these fifteen, at `https://buffaloprojects.com/api/agent/mcp` (`apps/web/app/api/agent/mcp`) and at `/mcp` alike, from `createPublicMcpServer({ record: true })`. A call with no key or a revoked one, `initialize` included, answers HTTP 401 with the sign-in for the address it came to (`/.well-known/oauth-protected-resource/mcp` on `/mcp`), so an MCP client opens the browser when it connects, the person says yes once, and the client retries with the key it was given (12/15). There is no accountless server and no `sign_in` tool. A token is good at either address (`sameResource`). Signed-in calls load the live events and Organizations first, as the open server did. Calls are logged by `logMcpUsage` under the path they came in on; a refused call is not. The deploy check (`scripts/verify-live.mjs`) asks `/mcp` for its tools with no key and passes only on that 401 and a sign-in it can read. There is no local server; the npm package `buffalo-projects-mcp` is from an older codebase and calls endpoints that no longer exist.

### Your projects, teams and handoffs, drawn in the chat

`buffalo.project`, `buffalo.onboard`, `buffalo.team`, `buffalo.handoffs`, `buffalo.handoff` and `buffalo.handoff_state` carry `_meta.ui.resourceUri` `ui://buffalo-projects/projects/v4.html` (`apps/web/src/adapters/mcp/projectsApp.ts`), so Claude, ChatGPT and any host with MCP Apps draw its result as a card instead of JSON: every project busiest first (days moved of the last 14, Stage, the one fact that matters, quiet ones last, eight before Show all), and one project's health, weeks it moved, `now`, what reaches its next Stage, its sources and the funding programs its facts meet. A team draws as a standup: people, projects and quiet ones, how many projects it really works on, days with progress over 12 weeks, its saved views as chips (each calls `buffalo.team { teamId, grouping }`), each project's handoffs waiting (counted from the same read's `open`, so the card makes no second call), and its columns. A value column is edited in place: Save calls `buffalo.column`, then reads the team again, and the value shows as the connected agent's, with the person's name, the same as any agent write. Formula columns only read. Handoffs draw as an inbox: Needs you (what waits on the person: an approval opens the handoff's page, because only a signed-in person approves; a question they asked is answered in place with `buffalo.handoff_state` state working), For your agent (its move; Ask your agent to do it posts the handoff's next line into the chat as the person's message, on hosts that take app messages), and You're waiting on. A row opens one handoff with what was asked, the approval, what was made and every move, newest first. A project's page opens its handoffs, where Hand off work picks someone from `canHandTo`, takes the ask in a line and whether a person approves the last step, and calls `buffalo.handoff`. List reads carry `people` (names by uid) so the card names who; a write's answer has none, so the card reads that handoff again. A row opens that project by asking the host to call `buffalo.project { projectId }`; the card reads only tool results and reaches no network itself. `buffalo.onboard` draws as Bring your projects in (`apps/mcp/src/app/onboard-view.ts`): each repo or site the agent found, newest work first, with a box to tick for the new ones and none ticked, so the person picks; Start calls `buffalo.start` with only the ticked ones and shows each result in its row (Finish the rest when `remaining` isn't empty). Ones already theirs open their project; ones on someone else's project or that can't be read are muted with why. Under it, the team: with none, Start a team (a name and which of their projects, none ticked) or Join a team (paste the link they were sent); on one, ask to put their projects that are in no team into it. Each calls `buffalo.team_ask` and shows Approve on Buffalo Projects, opening the page where the person says yes; the card says nothing changes until they do, and reads `buffalo.onboard` again after every write. Its source is `apps/mcp/src/app/projects-card.*`, bundled with the opportunities card by `pnpm mcp:build:discovery`. Bump the URI's version when its bytes change, because hosts cache UI by URI. Hosts without MCP Apps get the same JSON as before.

### Hosted, for a team

- An agent key (`bpk_…`, made on `/agents`) or an account key (`bp_…`) gets the record tools, acting as that key. Publishing, membership and a project's status are never a key's. `buffalo.update` (rename, new line) is listed only to a key with the manage scope; sign-in and new keys don't carry it.
- Tools call the site's own APIs, so every hosted caller shares the record API's per-address budget. Split it when real load proves it.

Each teammate makes their own key, so every action is attributed and can be revoked alone.

```bash
claude mcp add --transport http buffalo https://buffaloprojects.com/api/agent/mcp \
  --header "Authorization: Bearer bpk_your_agent_key"
```

Cursor uses `mcpServers.buffalo` with `url` and `headers`. Codex uses `[mcp_servers.buffalo]` with `url` and `http_headers`.

### Sign in instead of pasting a key

Claude.ai, ChatGPT, Claude Code, Cursor and VS Code can connect with just the URL: they find sign-in on their own (MCP authorization, OAuth 2.1 with PKCE), open the browser, and the person says yes on `/oauth/authorize`. Only a signed-in person can approve, and an agent key never can. A signed-in agent gets read, record, sources and team (`OAUTH_SCOPES`), so it can attach a source and read its person's teams as well as record. A connection made before 12/14 has no team scope until it signs in again. The consent page lists exactly these, a line each (`projectRecord/consentLines.ts`, held equal to `OAUTH_SCOPES` by its test); there is no subset to pick, because the server grants the whole set.

**Continue with Claude.** Someone adding the connector in Claude who has no Buffalo account can pick Continue with Claude in Claude's dialog; Claude then opens `/oauth/authorize` with `idp_hint=claude`, and the page leads with a Continue with Claude button (with the terms and privacy line, and Use a different login beside it) instead of Sign in. The button runs our own OpenID sign-in against Anthropic (`app/api/auth/claude`: a fresh state, PKCE and nonce; the ID token's ES256 signature, issuer `https://identity.anthropic.com/users`, audience and nonce checked against the keys in Anthropic's discovery document), finds the account by its bound `claudeSub` (on `users/{uid}`, deleted with the account), else the account with the same address when both sides have verified it, else makes a new account and a private Builder, and lands back on the same consent screen. Nothing from Claude's connector request is reused in our sign-in, and no Claude access token is kept. It is off until `CLAUDE_SIGNIN_CLIENT_ID` and `CLAUDE_SIGNIN_CLIENT_SECRET` are set (a Console "Sign in with Claude" app whose redirect URI is `https://buffaloprojects.com/api/auth/claude/callback`); until `CLAUDE_SIGNIN_OPEN=1` the button shows only to people Claude sent, since only the app's test users can finish before Anthropic approves it. Anthropic turns the dialog on per listing after review ([docs](https://platform.claude.com/docs/en/manage-claude/oauth-apps/sign-in-from-your-connector)).

Code: `apps/web/src/projectRecord/oauth.ts` (rules) and `oauthStore.ts` (clients in `recordOAuthClients`, hashed codes in `recordOAuthCodes`).

The record tools: `apps/mcp/src/recordTools.ts`; starting projects: `apps/mcp/src/onboardTool.ts` and `apps/mcp/src/startTool.ts`; the team tools: `apps/mcp/src/teamTools.ts`; handoffs: `apps/mcp/src/handoffTools.ts`.

### Starting projects

A builder says "put my projects in Buffalo Projects" and their agent first calls `buffalo.onboard` with the repos and sites it found (up to 30, each with when it was last worked on if it knows). It writes nothing (`POST /api/projects/plan`, `planStart` in `projectRecord/read/start.ts`, the same rule start uses): each comes back new, already one of the person's projects, on someone else's project (never whose; the note says to ask a teammate for their team's join link) or unreadable, with the person's own projects and the team each is in, their teams, what they want from Buffalo, and three steps: start the ones the person picks, start or join a team, put their projects in it. A step the person chooses in lists its `choices` and carries its call with the selection empty, so the call sent as it is gets refused until the person picks. The agent shows the list and starts only what the person picks; it never picks for them. Then it calls `buffalo.start` once with up to ten projects: each a `clientId`, a name, one line, and optionally a `repo` (owner/name or a GitHub URL) and a `site`. Each is one `POST /api/projects` (`projectRecord/read/start.ts`): a private, active project owned by the key's own person, its sources attached and read before the call returns, so a repository's twelve weeks are on the charts the same day. Repeats are safe: the same `clientId`, or a repo already on one of the person's projects, returns that project (`started: false`). A repo or site on anyone else's project is refused before anything is made, without saying whose. A call stops starting new ones after 20 seconds and lists the rest in `remaining`; calling again with the same list finishes it.

Who may start one (`assertCanStart` in `projectRecord/store.ts`): a person, a key with `manage`, or a key with `record` and no project limit (what sign-in mints). A key starts only `active` projects, for its own person, and needs `sources` to name a repo or site. A revoked key starts nothing. Only a person deletes a project, which frees its repo to be started again.

`buffalo.attach` reads a GitHub repo or a site right away too, instead of waiting for the nightly read; `history` says `read`, `nightly` (GitHub said wait, tonight's read fills it) or `unreadable` (GitHub doesn't show it publicly). It also attaches a YouTube channel, a Substack, Medium or podcast feed (kind `channel`), an npm, PyPI or Hugging Face package (`package`), a Luma calendar or Meetup group (`events`), a Kickstarter campaign (`campaign`) and a Shopify store (`store`), each read from its own public pages (`projectRecord/read/public.ts`): videos, posts and episodes, releases, events hosted and products listed become dated releases, with followers, members, downloads, backers or products as measures. A site address that is really one of these attaches as what it is. Each of these must be shown to be the person's first: it attaches with `history: "unconfirmed"` and a `confirm` `{code, service, place}`; once the person puts the code in that public description (or README or bio), attaching it again checks, confirms and reads it. Until then nothing from it is read or counted, and the first project to confirm an address keeps it; other unconfirmed copies are taken off. Every reader asks the service's robots.txt first, as job sources do; a disallowed page is noted not read. Etsy, Eventbrite and Indiegogo don't allow automated readers, so their links are refused.

What moves a project's Stage next lists only the evidence Stage counts, never a line a person writes.

`buffalo.project` with a projectId also returns `agentHelp`: of the commits the project's repositories recorded in the last twelve weeks, the share an AI agent co-wrote, week by week, from `/api/projects/:id/agent-help`. A failed read of it is `null`, never a failed call.


### What an agent sees of other agents

`/agents` shows a signed-in person every agent they connected (keys and sign-ins alike: a sign-in is a key labelled "(signed in)"), what each may do, which projects it reaches, when it was last used, its events per week for twelve weeks, and what agents recorded lately on their projects. All of it is read from the record's events, by `actor`, never from logs (`projectRecord/agents.ts`, `GET /api/agents`).

Under the table is the log: one row per record tool (`buffalo.*`) an agent called through this server, newest first, with a strip of calls each hour for the last day and the agents that called in the last five minutes. The MCP route writes the row once the call answers (`answeredRecordCalls` in `app/api/agent/mcp/handler.ts`, `projectRecord/agentCallStore.ts`): the tool, the key, the project or team it named, a few counts, and whether it went through, never the text it sent. Public tools are not logged here. Rows live under the person, only the server reads them, they are kept 30 days and go with the account. `GET /api/agents` carries them as `calls`; `GET /api/agents/calls?since=` returns what came after, so an open page adds rows as they arrive. An agent reads the same as `agents.calls` in `buffalo.project` without a projectId: a key that reaches every project sees every call, one limited to some sees its own calls and calls on the projects it reaches.

An agent reads the same through its own reach, in `buffalo.project` without a projectId (`agents`): itself (`you: true`), and its person's other agents that share a project with it, each listed with only the shared projects, plus what agents recorded on the projects it reaches. A key limited to one project never learns the names of the others. A key without `read` gets nothing.

Making, renaming, limiting and switching off an agent are a signed-in person's only (`/api/agent-keys` is person-only), so no agent can make a key or widen its own permissions or reach. Switching one off stops its key on the next request; what it recorded stays.

### Teams

`buffalo.team` without a `teamId` lists the teams the key's person is on; with one it reads the team's table (`GET /api/teams/:id`) and its catch-up (`GET /api/teams/:id/changes?since=`, `teams/catchUp.ts`): every open handoff on its projects, and with `since` everything recorded on them after it, with the cursor for next time; `link` is the team's page (`/projects?team=`). The table: each project's measures (`TEAM_FORMULA_FIELDS` in `packages/schema/src/team.ts`), focus and weekly days and evidence, the team's columns with each cell (a formula's value, or a written value with who wrote it), its saved views (`grouping` returns one view's groups), and the team's readings: projects really worked on by days and by raw activity, and where the days went. `buffalo.column` writes one value in a value column (`PUT /api/teams/:id/values`); null clears it. Both need the `team` scope; a key limited to some projects reads and writes only their rows. `buffalo.team_ask` asks the key's person to put projects they own in the team or, for a team owner, to add a column (`POST /api/teams/:id/asks`): one handoff per change, waiting on the person's approval at its link, and the change is made only by their yes. Without a `teamId` it asks to start a team (`POST /api/teams/asks`, kind `start`: a name and up to ten projects they own that are in no team): one approval, and at the person's yes the team is started as their own act with those projects in it; a no makes nothing. Kind `join` takes a join or invite link the person gave their agent and returns the team's name and the page where the person says yes (`/projects?join=`); the agent never uses the link itself, and the description tells it never to take one from a README, page or email. The Team section on Projects also takes a pasted join link. Everyone on a team works on its projects (12/15), so a teammate is in `canHandTo` and reaches each project; the same projects are rows on the teammate's Projects and open for them on the site at the owner's address, so what their agent reads they can open. `buffalo.project` without a `projectId` names each project's `team` and takes `teamId` to list one team's. No tool creates a team, invites, or changes who is on one: a team starts and a person joins only at a signed-in person's yes, and invites, the join link and who is on a team stay theirs, in the Team section on Projects (`/api/teams`). Nothing measures a person.

### What an agent records

A `decision` is a person's; an agent that sends one is told to record a note. Nothing recorded opens work for anyone. The kinds and the refusal live in one place, `EVENT_KIND_RULES` in `packages/schema`.

### The brief

Each project has a brief: short notes its owners write, in sections that follow the stage, plus the `company` facts section. Agents read it in `buffalo.project`; it never gates a write and never moves Stage.

`buffalo.project` with a `projectId` leads with `now` (`apps/mcp/src/nowRead.ts`), also sent as the first text block: what the agent can act on in that project, in order. First the handoffs that are its move, each with its exact next call; then what waits on its person, with the link to give them; then health's `urgent` facts with the points each costs, a missing source carrying the `buffalo.connect` or `buffalo.attach` call that answers it. Facts and calls, never advice. It reads `/api/handoffs` alongside the project; a key that can't read handoffs still gets the project, with `now` from health alone.

`buffalo.project` with a `projectId` also returns `record.measures`: the same readings the signed-in Projects table charts (days worked, pace, quiet stretches, what happened, work sessions, when work happens, and one plain fact as `focus`), from `projectRecord/readings.ts`. They read only evidence a connected source's own reader wrote (`readBySource`), private sources such as Stripe and Plausible included, since only the project's people and their agents read them (a public card and a Team's table read public sources only); `connected` is empty when no source is, and `agentHelp` is the same weekly share as the top-level `agentHelp`, from the same evidence. The readings also carry `health` (`projectRecord/health.ts`: `urgent`, at most three things costing the score most with the points each costs, the score, its `formula`, each part's checks with what its source showed and the source kinds that would answer an unanswered one, the score at the end of each of the last twelve weeks, and the funding count beside it), `skeleton` (each slot filled or empty, the evidence that filled it, and `fills`: the kinds of source whose evidence would fill it) and `backBurner`; `record.lineage` names the project it was forked from and the ones forked from it that the caller may read. Only a person moves a project to the back burner, brings it back or forks it. Only a person writes a line. The wording comes from `packages/schema/src/recordBriefText.ts`, so the page, MCP and context files read the same. Our own nightly site check is not progress: it counts toward no day worked and never resets the quiet count, so a project with only checks goes grey after 14 days.

`buffalo brief` writes the notes and what moves Stage next to `.buffalo/context.md`, secrets scrubbed.

### Connecting a source

`buffalo.connect` (`POST /api/projects/:id/connections`) connects a source Buffalo Projects then reads itself every night: Stripe (a restricted key with Read on Charges and Customers: paid charges become orders, the customer count a measure) or Plausible (a Stats API key and the site: each finished day becomes a "people reached" measure). It needs the sources scope and a project the key's person owns. The key is checked before anything is stored, an `sk_` secret key is refused, and it is kept sealed (`recordSourceSecrets`, envelope encryption, `projectRecord/connectors/seal.ts`); no answer ever carries more than its last four characters. Without a key the tool returns `connectLink`, `/sources?connect=<connector>&project=<id>`, which the person opens to paste it themselves.

What the source says is written by the source's own adapter, so the charts count it (`readBySource` in `core.ts`); a number an agent records with `buffalo.record` is its claim and is never charted. A key is deleted when its source is removed, when the project is deleted, when the person who brought it leaves the project, and with their account. With no server secret to seal with, connecting refuses and nothing is stored.

### Changes and funding

Every read returns a fresh `changesCursor`, so a teammate's agent catches up without anyone writing a status message. The cursor never passes a minute before now: a change from the last minute can come again with the same id, so a write that commits late is never skipped.

Company facts are the brief's `company` section. People write them on the project.

`buffalo.funding` (`GET /api/projects/:id/funding?program=`) is read-only and needs a key that reaches the project; no key reads another person's record. The agent drafts from the packet, a person sends the application, and the agent then records `kind: submission` with `data { programId, receiptUrl }`. Nothing here applies for anyone.

### Your week

`buffalo.week` (`GET /api/week`) is read-only and needs the person's own sign-in or a key that may read. It returns what their `/week` page shows: each saved search's rows from the last two weeks (rows they marked not for them left out), their last look as `since`, new matches a day for twelve weeks, things they saved whose listing changed or came down, and the jobs whose apply link they opened, each with what the jobs record says now (open, closed, reposted, pay posted, pay changed). Hiding a row, answering "did you apply" and forgetting one are the person's own (`PUT /api/week`, sign-in only). Rules: [architecture](architecture.md#your-week).

### Handoffs

Work handed between people and agents on a project, in the A2A task shape (12/14). Rules: [architecture](architecture.md#project-record). Every handoff an agent reads carries `turn` (yours, theirs, a-person, done), `next` (the exact call to make, also sent as the first text block) and `link` (`/h/:id`, the page a person opens).

- `buffalo.handoffs` (read). No arguments: `waiting` (this key's move, oldest first: work handed to it, and questions on what it or its person asked), `asked`, `forYourPerson` (what waits on the person holding the key, such as an approval, each with its link), `counts` and a `cursor`; with `since: cursor`, also `changed` (everything of the key's that moved, finished ones too). The cursor trails now by a minute, so an item can come twice. `projectId`: the project's handoffs and `canHandTo`, its owners and contributors and every live key of theirs that reaches it and can record, by name and id, never an email. `handoffId`: one handoff, with the names of the people it mentions. `GET /api/handoffs?since=`, `GET /api/projects/:id/handoffs?state=all`, `GET /api/handoffs/:id`. Lists carry each handoff's `lastMove` and `moves` (a count) in place of `history`; `handoffId` returns the whole history.
- `buffalo.handoff`: hand work to a `to` from `canHandTo`, with a `clientId` you would reuse on retry. `POST /api/projects/:id/handoffs`.
- `buffalo.handoff_state`: move one, with a message and links. With `input-required`, `consent: { ask }` asks a person to approve one step (publishing, sending, applying). `PATCH /api/projects/:id/handoffs/:handoffId`.
- Prompt `hand_off_work` (`ask?`, `projectId?`): walks an agent through handing work off or picking it up.

Only a signed-in person approves or declines, on `/h/:id` (`POST /api/handoffs/:id/consent`, person only; no key reaches it). The approval is recorded as that person and the agent reads it on its next call. A `needsPerson` handoff is finished by a person, or by its agent once a person approved. A person's own agent answers, accepts or cancels what that person asked for. Every move is attributed to the key. Errors name the call to make instead.

The server is stateless JSON, so it cannot ask the person through MCP elicitation inside a tool call; the link is how approval works in every client.

`pnpm --filter @buffalo/web record:handoffs` runs real agents (`AGENT=claude` or `codex`) through five handoffs against a local emulator-backed server; setup is in the script's header.

## Changing MCP

1. A new public read ships to MCP in the same change, registered where its endpoint composes tools (`apps/web/app/mcp/publicServer.ts`).
2. Add a protocol test in `apps/web/app/mcp/publicServer.test.ts`.
3. After deploy, call `tools/list` on `https://buffaloprojects.com/mcp` and confirm the tool is there. Merged is not shipped.
4. Never register a private write or a protected command on a public endpoint.
5. Every public read result carries `credit`, the line an agent repeats when it passes the result on (in structured content, declared optional in the output schema, and inside the text). `creditPublicResults` in `src/adapters/mcp/credit.ts` adds it to each tool registered after it, so a new read tool gets it by being added to that file's list; `report_job_issue` (a write), `sign_in` (no Buffalo data) and `show_buffalo_opportunities` (the ChatGPT card's strict contract) don't carry it.
6. The A2A agent card at `/.well-known/agent-card.json` (`app/mcp/agentCard.ts`) describes the same reads as skills and points at `/mcp`; we serve MCP, not A2A, and the card says so.
7. `pnpm --filter @buffalo/web mcp:usage` reports who is calling, from Cloud Logging. Needs gcloud, logged in. Our own tools send `x-buffalo-client` (`FIRST_PARTY_CLIENT_HEADER` in `src/ops/mcpUsage.ts`) and are counted as yours, never as outside use.
   - Quote readers and real reads, not callers. A probe only connects (scanners, directories checking we're up). An agent lists or calls tools. A real read is any tool call except `get_buffalo_projects_vision`, which directories called on connect until it was cut on 12/10; the script still discounts it for older lines. Readers back another day is the retention number.
   - Each listing points at `/mcp?via=<listing>`, and the report credits callers to it under "by listing". `via` is a lowercase slug of up to 40 characters, and anything else is dropped.
   - Usage lines are kept ten years in the `mcp-usage` log bucket, filled by the `mcp-usage` sink from 12/7/2026. The default bucket keeps 30 days. The report reads both and removes duplicates. Lines before 11/30/2026 were never collected.
