# Public MCP

Which endpoint a client should use and what each can do. Verified live on November 2, 2026: `tools/list` on `https://buffaloprojects.com/mcp` returned 22 tools. A new tool isn't live until it's merged, deployed and shows up in that list.

## Endpoint map

| Endpoint or package      | Intended use                                                                    | Authority                                                                           |
| ------------------------ | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `/mcp`                   | Canonical public discovery: network, Jobs, Events, build records and the vision | Accountless, rate-limited, public projections only                                  |
| `/api/jobs/mcp`          | Compatible Jobs-only remote endpoint                                            | Accountless; optional organization-key attribution/fair-use limits remain unchanged |
| `/api/mcp`               | Existing organization Discovery service                                         | Organization bearer key required; not a public alias                                |
| `/network-mcp`           | Future protected network operations                                             | Default OAuth adapter and command service absent; intentionally unavailable         |
| `apps/mcp`, `apps/cli`   | Builder project/work continuity                                                 | Local/owner-authorized access, not accountless publication                          |
| `buffalo-projects-tools` | Separate public job-application MCP                                             | Local candidate state and host-mediated action; not this transport                  |

Use the remote Streamable HTTP URL `https://buffaloprojects.com/mcp` in a compatible client. JSON configuration fields vary by client. Do not present local stdio configuration as working in a browser-hosted assistant. Host subscriptions and capabilities are separate from Buffalo access.

`POST` carries protocol requests. `GET` and `DELETE` return 405 on the existing stateless public endpoint; a browser GET is not a health check. `OPTIONS` returns 204. Private network writes are not enabled.

## Public tools

Network tools: `find_what_matters`, `network_find_organization`, `network_get_organization`, `network_list_organization_activity`, `network_get_space`, `network_list_public_cohorts`, `network_get_public_cohort`, and `network_resolve_canonical_identity`.

The three Jobs tool registrations also compose into `/mcp`: `search_jobs`, `get_job`, `list_job_sources`. Their argument schemas and output shapes remain compatible with the [Jobs-only endpoint](../jobs-mcp.md). The Jobs-only endpoint also registers `report_job_issue`, which stores a listing report through the `jobReports` store and budget that `POST /api/jobs/reports` uses; `/mcp` stays read-only and does not register it.

The four Events tools, `search_events`, `get_event`, `get_event_history` and `list_event_sources`, are the same registrations served by the Events-only endpoint `/api/events/mcp` (`src/events/mcp.ts`). Build tools (`list_project_asks`, `get_project_ask`, `list_project_credits`, `list_builder_credits`, `list_weekly_outputs`, `get_weekly_output`, `list_project_exhibits`, `get_project_exhibit`) add public build records, With the discovery renderer `show_buffalo_opportunities` and the vision tool, that makes 25 read tools on `/mcp`. Intelligence tools are registered only when `BUFFALO_INTELLIGENCE_ENABLED=1`. Existing network resource templates remain with the public network reader.

`get_buffalo_projects_vision` (`src/buildSeason/mcp.ts`) is registered on `/mcp`, `/api/jobs/mcp` and `/api/events/mcp`, and each server's instructions point to it. It takes no input and returns what the /vision page says: each piece with the stage its folder shows (from `BUILD_SEASON_PIECE_STAGES`), the email list URL, and the weekly Tuesday nights with the next three dates, holiday weeks skipped. It signs no one up. It answers questions about Build Season, the page's former name, so assistants send people to /vision. The standalone aliases therefore list four tools each.

Example tool arguments:

```json
{
  "name": "search_events",
  "arguments": {
    "query": "manufacturing",
    "from": "2026-10-13",
    "to": "2026-11-01",
    "limit": 20
  }
}
```

```json
{
  "name": "search_jobs",
  "arguments": { "sector": "manufacturing", "limit": 20 }
}
```

These are examples of tool-call payloads, not claims that results exist for those criteria. Fetch an Event by the exact returned ID with `get_event`.

## Event semantics

Events come from the published Events snapshot built by `scripts/refresh-events.ts` and `src/events/pipeline.ts` (feeds, page extraction and Jev relevance, dedupe and builder-fit decisions). Search uses the shared `searchEvents` API from `src/events/search.ts`, the same one the map uses. Every query word must match the event's name, family, type, host, venue, audience or place. Results are soonest occurrence first inside the inclusive `from`/`to` window; `from` defaults to today. Limits are 1–50 (default 10) with `offset` pagination. Reads never re-fetch the organizer; `checkedAt` and `sourceUrl` stay with every event, and `list_event_sources` reports the snapshot's source runs and feeds.

## Privacy, compatibility and remaining hardening

Only enumerated public fields cross the Event boundary. Tools do not register attendees, contact organizers, submit applications or expose cohort rosters. Public queries should contain non-identifying criteria. Individual tool annotations and descriptions carry the same read-only boundary as their domain behavior.

Transport and rate-limit behavior are retained. Public HTTP Origin validation, payload bounds, abusive-input handling, source failures and host compatibility still require explicit release verification; the composition is not a blanket security certification. Do not enable protected commands to simplify client setup.

No new dependency, database, paid model call or public route family is needed for the deterministic Event reads. Existing natural-language discovery may use its configured interpreter and has separate operating costs.

## Verify

Run the focused commands in [Contributing](../../CONTRIBUTING.md), then the full repository release gate. `publicServer.test.ts` exercises the actual HTTP handler and MCP SDK with a synthetic Events snapshot and a publication-safe reader. It checks tool count, Jobs-only and Events-only parity, invalid input and absence of private mutations.
