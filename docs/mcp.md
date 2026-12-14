# Buffalo Projects MCP

Free access to the Buffalo and Western New York record: jobs, events, organizations, funding and project checks. Nothing about a builder is public (12/8), so there are no builder reads; `check_project_address` reads any project's site or repository by its address. No account. Every tool reads, except `report_job_issue`, which files a note for maintainers. Every result carries its source and check time.

The tool list is `PUBLIC_MCP_TOOLS` in `apps/web/app/mcp/serverCard.ts`, checked against `tools/list` by `apps/web/app/mcp/publicServer.test.ts`; production `tools/list` is what's live. A tool isn't live until it's merged, deployed and listed by `tools/list`.

## Endpoints

| Endpoint                                        | Use                                                                                                                                        | Auth                                        |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| `https://buffaloprojects.com/mcp`               | The one public server. Organizations, Jobs, reports, Events, funding, address checks                                                       | None. Rate-limited, public projections only |
| `/api/jobs/mcp`, `/api/events/mcp`              | Retired 12/10. Every method answers 308 to `/mcp`, so saved clients keep working                                                           | None                                        |
| `https://buffaloprojects.com/api/agent/mcp`     | Every public tool plus a builder's own Projects ([record tools](#project-record-tools-builder-mcp-beta)); `/mcp` answers the same to a key | OAuth sign-in or a key                      |
| `apps/cli`                                      | The `buffalo` command: a builder's own Projects, run locally                                                                               | Local, owner-authorized                     |
| `buffalo-projects-tools` (separate public repo) | Job-application helper with local candidate state                                                                                          | Local; not this transport                   |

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

## Listings

`server.json` at the repository root is the official MCP Registry entry (`io.github.rhinehart514/buffalo-projects`). The registry name is GitHub-namespaced, so it stays. `.github/workflows/mcp-registry.yml` publishes it when it changes on `main`. The registry refuses a version it already has, so bump `version` with any change.

## Tools on `/mcp`

Names, arguments and limits: the tool list above and each tool's schema in `tools/list`.

`coverageDetail: "compact"` on `search_jobs` trims what comes after the jobs. On a 3-job search the failed-read reasons alone were 8.8K characters, more than the jobs.

`get_jobs_report` and `get_pay_by_role` return aggregates and links, never job rows; the CSV stays a link. Tech group medians are withheld below five disclosed postings and rounded to $100, as on the page. Pay by role is employer-posted only and appears at five postings with pay. `noEquityStated` is true only when the program's page says it takes no equity.

## Contracts worth knowing

- **Authority.** The credited employer or organizer is authoritative. These tools never apply, register, contact anyone or rank a candidate. Send non-identifying criteria only.

## Project record tools (builder MCP, beta)

`apps/mcp` holds ten tools over a builder's own projects, teams and handoffs. There is one server (12/14): a caller with a key or a sign-in gets every public tool and these ten, at `https://buffaloprojects.com/api/agent/mcp` (`apps/web/app/api/agent/mcp`) and at `/mcp` alike, from `createPublicMcpServer({ record: true })`. A caller with no key on `/mcp` gets the public tools only. Keyed calls are logged by `logMcpUsage` under the path they came in on. There is no local server; the npm package `buffalo-projects-mcp` is from an older codebase and calls endpoints that no longer exist.

### Hosted, for a team

- An agent key (`bpk_…`, from Add agent) or an account key (`bp_…`) gets the record tools, acting as that key. Publishing, membership and a project's status are never a key's.
- Tools call the site's own APIs, so every hosted caller shares the record API's per-address budget. Split it when real load proves it.

Each teammate makes their own key, so every action is attributed and can be revoked alone.

```bash
claude mcp add --transport http buffalo https://buffaloprojects.com/api/agent/mcp \
  --header "Authorization: Bearer bpk_your_agent_key"
```

Cursor uses `mcpServers.buffalo` with `url` and `headers`. Codex uses `[mcp_servers.buffalo]` with `url` and `http_headers`.

### Sign in instead of pasting a key

Claude.ai, ChatGPT, Claude Code, Cursor and VS Code can connect with just the URL: they find sign-in on their own (MCP authorization, OAuth 2.1 with PKCE), open the browser, and the person says yes on `/oauth/authorize`. Only a signed-in person can approve, and an agent key never can. A signed-in agent gets read, record, sources and team (`OAUTH_SCOPES`), so it can attach a source and read its person's teams as well as record. A connection made before 12/14 has no team scope until it signs in again.

Code: `apps/web/src/projectRecord/oauth.ts` (rules) and `oauthStore.ts` (clients in `recordOAuthClients`, hashed codes in `recordOAuthCodes`).

The record tools: `apps/mcp/src/recordTools.ts`; the team tools: `apps/mcp/src/teamTools.ts`; handoffs: `apps/mcp/src/handoffTools.ts`.

What moves a project's Stage next lists only the evidence Stage counts, never a line a person writes.

`buffalo.project` with a projectId also returns `agentHelp`: of the commits the project's repositories recorded in the last twelve weeks, the share an AI agent co-wrote, week by week, from `/api/projects/:id/agent-help`. A failed read of it is `null`, never a failed call.

These are not on the public `/mcp` endpoint.

### Teams

`buffalo.team` without a `teamId` lists the teams the key's person is on; with one it reads the team's table (`GET /api/teams/:id`): each project's measures (`TEAM_FORMULA_FIELDS` in `packages/schema/src/team.ts`), focus and weekly days and evidence, the team's columns with each cell (a formula's value, or a written value with who wrote it), its saved views (`grouping` returns one view's groups), and the team's readings: projects really worked on by days and by raw activity, and where the days went. `buffalo.column` writes one value in a value column (`PUT /api/teams/:id/values`); null clears it. Both need the `team` scope on a key with no project limit. No tool creates a team, invites, or changes who is on one: those are a signed-in person's, on `/api/teams`. Nothing measures a person.

### What an agent records

A `decision` is a person's; an agent that sends one is told to record a note. Nothing recorded opens work for anyone. The kinds and the refusal live in one place, `EVENT_KIND_RULES` in `packages/schema`.

### The brief

Each project has a brief: short notes its owners write, in sections that follow the stage, plus the `company` facts section. Agents read it in `buffalo.project`; it never gates a write and never moves Stage.

`buffalo.project` with a `projectId` also returns `record.measures`: the same readings the signed-in Projects table charts (days worked, pace, quiet stretches, what happened, work sessions, when work happens, and one plain fact as `focus`), from `projectRecord/readings.ts`. They read only evidence a connected source wrote itself (`sourceStandsBehind`); `connected` is empty when no source is, and agent help is `null` until it is measured. The readings also carry `skeleton` (each slot filled or empty, the evidence that filled it, and `fills`: the kinds of source whose evidence would fill it) and `backBurner`; `record.lineage` names the project it was forked from and the ones forked from it that the caller may read. Only a person moves a project to the back burner, brings it back or forks it. Only a person writes a line. The wording comes from `packages/schema/src/recordBriefText.ts`, so the page, MCP and context files read the same.

`buffalo brief` writes the notes and what moves Stage next to `.buffalo/context.md`, secrets scrubbed.

### Changes and funding

Every read returns a fresh `changesCursor`, so a teammate's agent catches up without anyone writing a status message. The cursor never passes a minute before now: a change from the last minute can come again with the same id, so a write that commits late is never skipped.

Company facts are the brief's `company` section. People write them on the project.

`buffalo.funding` (`GET /api/projects/:id/funding?program=`) is read-only and needs the project's own key; the public `/mcp` never reads a private record. The agent drafts from the packet, a person sends the application, and the agent then records `kind: submission` with `data { programId, receiptUrl }`. Nothing here applies for anyone.

### Handoffs

Work handed between people and agents on a project, in the A2A task shape (12/14). Rules: [architecture](architecture.md#project-record). Every handoff an agent reads carries `turn` (yours, theirs, a-person, done), `next` (the exact call to make, also sent as the first text block) and `link` (`/h/:id`, the page a person opens).

- `buffalo.handoffs` (read). No arguments: `waiting` (this key's move, oldest first: work handed to it, and questions on what it or its person asked), `asked`, `forYourPerson` (what waits on the person holding the key, such as an approval, each with its link), `counts` and a `cursor`; with `since: cursor`, also `changed` (everything of the key's that moved, finished ones too). The cursor trails now by a minute, so an item can come twice. `projectId`: the project's handoffs and `canHandTo`, its owners and contributors and every live key of theirs that reaches it and can record, by name and id, never an email. `handoffId`: one handoff, with the names of the people it mentions. `GET /api/handoffs?since=`, `GET /api/projects/:id/handoffs?state=all`, `GET /api/handoffs/:id`.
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
5. `pnpm --filter @buffalo/web mcp:usage` reports who is calling, from Cloud Logging. Needs gcloud, logged in. Our own tools send `x-buffalo-client` (`FIRST_PARTY_CLIENT_HEADER` in `src/ops/mcpUsage.ts`) and are counted as yours, never as outside use.
   - Quote readers and real reads, not callers. A probe only connects (scanners, directories checking we're up). An agent lists or calls tools. A real read is any tool call except `get_buffalo_projects_vision`, which directories called on connect until it was cut on 12/10; the script still discounts it for older lines. Readers back another day is the retention number.
   - Each listing points at `/mcp?via=<listing>`, and the report credits callers to it under "by listing". `via` is a lowercase slug of up to 40 characters, and anything else is dropped.
   - Usage lines are kept ten years in the `mcp-usage` log bucket, filled by the `mcp-usage` sink from 12/7/2026. The default bucket keeps 30 days. The report reads both and removes duplicates. Lines before 11/30/2026 were never collected.
