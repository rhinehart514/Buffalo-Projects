# Buffalo Projects MCP

Free, read-only access to the Buffalo and Western New York record: jobs, events, organizations, public projects, asks and credits. No account. Every result carries its source and check time.

The code registers **29 tools** on `/mcp`. That is a count from the source, not a production reading. A tool isn't live until it's merged, deployed and listed by `tools/list`.

## Endpoints

| Endpoint                                        | Use                                                                                | Auth                                        |
| ----------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------- |
| `https://buffaloprojects.com/mcp`               | Canonical. Network, Jobs, Events, build records, vision                            | None. Rate-limited, public projections only |
| `/api/jobs/mcp`                                 | Jobs only. Compatible single-domain endpoint                                       | None. Optional org key                      |
| `/api/events/mcp`                               | Events only. Compatible single-domain endpoint                                     | None. Optional org key                      |
| `/api/mcp`                                      | Organization Discovery service                                                     | Organization bearer key required            |
| `/network-mcp`                                  | Protected network operations. Fails closed: no OAuth adapter, so nothing is served | Unavailable                                 |
| `apps/mcp`, `apps/cli`                          | A builder's own Projects and work, run locally                                     | Local, owner-authorized                     |
| `buffalo-projects-tools` (separate public repo) | Job-application helper with local candidate state                                  | Local; not this transport                   |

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

## Transport

- `POST` carries protocol requests. Responses are not cached.
- `GET` and `DELETE` return 405 on `/mcp`. A browser GET is not a health check. The Jobs and Events endpoints answer `GET` with metadata.
- `OPTIONS` returns 204.
- Every MCP endpoint has a per-IP budget, 120 requests a minute by default, checked before any key lookup.

## Tools on `/mcp`

Every tool is read-only, and inputs are strict: unknown arguments are rejected.

### Network

| Tool                                 | What it does                                                                                                                           | Key args                                                   |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `find_what_matters`                  | Plain-language search across jobs and events. Returns the filters it understood, per-criterion checks, at most one clarifying question | `request`, `kinds`, `clarified`, `limit` (1-12, default 6) |
| `network_find_organization`          | Find Organizations                                                                                                                     | `query`, `limit` (max 50)                                  |
| `network_get_organization`           | One Organization with its activity, Spaces and public Cohort summaries                                                                 | `idOrSlug`                                                 |
| `network_list_organization_activity` | Current Jobs, Events, Spaces and public Cohorts tied to an Organization                                                                | `organizationId`, `include`, `limit` (max 100)             |
| `network_get_space`                  | A Space's approved public facts                                                                                                        | `idOrSlug`                                                 |
| `network_list_public_cohorts`        | Cohorts that publish a summary                                                                                                         | `query`, `limit` (max 50)                                  |
| `network_get_public_cohort`          | One public Cohort summary, never a roster                                                                                              | `idOrSlug`                                                 |
| `network_resolve_canonical_identity` | Resolve an Organization, Space or Cohort id without merging ambiguous ones                                                             | `kind`, `idOrSlug`                                         |

### Jobs (`src/jobs/jobsMcpService.ts`)

| Tool               | What it does                                     | Key args                                                                                                                                                                                           |
| ------------------ | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `search_jobs`      | Search active openings                           | `query`, `location`, `employer`, `opportunityKind`, `sector`, `workMode`, `sourceTier`, `minPay`, `compensationPeriod`, `payDisclosed`, `newSince`, `sort`, `cursor`, `limit` (max 50, default 20) |
| `get_job`          | One opening                                      | `id`                                                                                                                                                                                               |
| `list_job_sources` | Sources in the snapshot: health, counts, quality | none                                                                                                                                                                                               |
| `report_job_issue` | Report a wrong listing. Jobs endpoint only       | `jobId`, `reason`, `note`                                                                                                                                                                          |

`search_jobs` has more filters than listed (`seniority`, `skill`, `shift`, `entryLevel`, `noDegreeRequired` and others). The schema in `packages/schema/src/discoverySearch.ts` is the source.

### Events (`src/events/mcp.ts`)

| Tool                 | What it does                                                  | Key args                                                                      |
| -------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `search_events`      | Upcoming events, soonest first                                | `query`, `from`, `to`, `host`, `type`, `offset`, `limit` (max 50, default 10) |
| `get_event`          | One event                                                     | `id`                                                                          |
| `get_event_history`  | A host's past and upcoming date counts and recurring programs | `host`                                                                        |
| `list_event_sources` | Source runs and the feeds and pages read                      | none                                                                          |

### Build records (`src/composition/publicProjectsMcp.ts`, `src/building/publicMcp.ts`)

| Tool                   | What it does                                                                             | Key args                                      |
| ---------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------- |
| `list_projects`        | Public Projects, newest activity first, twenty a page: computed Stage, site, open asks   | `query`, `stage`, `offset`                    |
| `get_project`          | One public Project as its page shows it: proof lines, every approved ask, latest updates | `handle`, `project`                           |
| `list_project_asks`    | Owner-approved asks and offers with status                                               | `query`, `status` (`open` or `all`), `cursor` |
| `get_project_ask`      | Recheck one ask                                                                          | `id`                                          |
| `list_project_credits` | Credits both sides kept on one public Project                                            | `handle`, `project`                           |
| `list_builder_credits` | A builder's public credits                                                               | `handle`                                      |
| `check_project_address` | Checks any address now, no account: Stage from what it shows, and each line with its source. Stores nothing (`src/projectImport/checkMcp.ts`) | `address`                                     |

### Funding (`src/funding/mcp.ts`)

| Tool                  | What it does                                                                                                       | Key args                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `search_funding`      | Open grants, loans, investment, competitions, accelerators and incubators for WNY founders, soonest first          | `query`, `kind`, `deadlineBefore`, `noEquity`, `limit` (max 50, default 20)                                     |
| `check_funding_fit`   | Which open programs a company qualifies for by each one's stated rules, open ones first, every rule with its quote | `place`, `age`, `team`, `raised`, `sector`, `mwbeCertified` (all optional), `kind`, `includeNotForYou`, `limit` |
| `get_funding_program` | One open program with every fact quoted from its source; null once its deadline passed                             | `id` (or a `/funding/{id}` URL)                                                                                 |

Every fact carries the organizer's own words in `quote` and the day it was found there in `checkedAt`. `noEquityStated` is true only when the program's page says it takes no equity.

### Federal money (`src/funding/federal/mcp.ts`)

| Tool                  | What it does                                                                                                                                              | Key args                                                                      |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `find_funding_calls`  | Grants.gov calls open or forecast to small businesses, each with what its Assistance Listings paid WNY recipients (USAspending). SBIR/STTR-titled calls first | `query`, `agency`, `wnyRecord` (default `wny-wins`), `status`, `closingBy`, `limit` (max 25) |
| `list_federal_buyers` | Agencies or NAICS industries that paid WNY small businesses through contracts, with SAM.gov open-solicitation links and the largest matching awards        | `by` (`agency` or `industry`), `query`, `limit` (max 25)                      |

Both read the same twice-daily cached snapshot as the federal section of `/funding` and return a `coverage` block naming which source answered.

### Other

| Tool                          | What it does                                                                                    | Key args                          |
| ----------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------- |
| `show_buffalo_opportunities`  | Renders a shortlist card for chosen Job and Event ids                                           | `jobs`, `events` (1-10 ids total) |
| `get_buffalo_projects_vision` | What Buffalo Projects is building and the Tuesday nights. Also on the Jobs and Events endpoints | none                              |

Intelligence tools register only when `BUFFALO_INTELLIGENCE_ENABLED=1`. They are not in the count.

The Jobs endpoint serves `search_jobs`, `get_job`, `list_job_sources`, `report_job_issue` and the vision tool. The Events endpoint serves the four Events tools and the vision tool.

## Contracts worth knowing

- **`firstSeenAt` vs `postedAt`.** `firstSeenAt` is when Buffalo Projects first indexed the opening. `postedAt` is the source's own date, when it gives one. They differ when a source omits a date or we start reading an employer with older postings.
- **`newSince`.** Filters on `firstSeenAt`, not `postedAt`. Pass the previous search's `coverage.checkedAt` to get only openings added since, with none skipped or repeated.
- **`sort`.** `newest` (default) or `builder-fit`.
- **Pagination.** Jobs and asks use an opaque `cursor`: follow `nextCursor` even when a filtered page is empty. Events use `offset`, and `pagination.nextOffset` is `null` on the last page. Projects use `offset` and a top-level `nextOffset`.
- **Projects follow the profile gate.** `list_projects` and `get_project` read only what `/b/{handle}/{project}` shows an anonymous visitor: public Projects on public, listed profiles. While `PUBLIC_PROFILES_OPEN` is off they return nothing. Stage is computed from evidence, never typed.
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

## Changing MCP

1. A new public read ships to MCP in the same change, registered where its endpoint composes tools (`apps/web/app/mcp/publicServer.ts`).
2. Add a protocol test in `apps/web/app/mcp/publicServer.test.ts`. It runs the real handler and SDK, and checks tool count, endpoint parity and invalid input.
3. After deploy, call `tools/list` on `https://buffaloprojects.com/mcp` and confirm the tool is there. Merged is not shipped.
4. Never register a private write or a protected command on a public endpoint.
5. `pnpm --filter @buffalo/web mcp:usage` reports who is calling, from Cloud Logging. Needs gcloud, logged in. Flags: `--since 30d`, `--json`, `--self-check`. Our own tools send `x-buffalo-client` (`FIRST_PARTY_CLIENT_HEADER` in `src/lib/publicMcp.mjs`) and are counted as yours, never as outside use.
