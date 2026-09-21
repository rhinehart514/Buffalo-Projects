# Public MCP

Implementation reference for the `codex/buffalo-build-foundation` change. New tools require merge, passing checks and verified deployment before they can be described as live.

## Endpoint map

| Endpoint or package | Intended use | Authority |
| --- | --- | --- |
| `/mcp` | Canonical public discovery; this change adds Jobs and Event read tools | Accountless, rate-limited, public projections only |
| `/api/jobs/mcp` | Compatible Jobs-only remote endpoint | Accountless; optional organization-key attribution/fair-use limits remain unchanged |
| `/api/mcp` | Existing organization Discovery service | Organization bearer key required; not a public alias |
| `/network-mcp` | Future protected network operations | Default OAuth adapter and command service absent; intentionally unavailable |
| `apps/mcp`, `apps/cli` | Builder project/work continuity | Local/owner-authorized access, not accountless publication |
| `buffalo-projects-tools` | Separate public job-application MCP | Local candidate state and host-mediated action; not this transport |

Use the remote Streamable HTTP URL `https://buffaloprojects.com/mcp` in a compatible client. JSON configuration fields vary by client. Do not present local stdio configuration as working in a browser-hosted assistant. Host subscriptions and capabilities are separate from Buffalo access.

`POST` carries protocol requests. `GET` and `DELETE` return 405 on the existing stateless public endpoint; a browser GET is not a health check. `OPTIONS` returns 204. Private network writes are not enabled by this change.

## Public tools

The eight existing public tools are preserved: `find_what_matters`, `network_find_organization`, `network_get_organization`, `network_list_organization_activity`, `network_get_space`, `network_list_public_cohorts`, `network_get_public_cohort`, and `network_resolve_canonical_identity`.

The same three Jobs tool registrations now also compose into `/mcp`: `search_jobs`, `get_job`, `list_job_sources`. Their argument schemas and output shapes remain compatible with the [Jobs-only endpoint](../jobs-mcp.md).

Three new Event tools are `search_events`, `get_event`, and `list_event_sources`. The combined public server therefore advertises fourteen read tools. Existing network resource templates remain with the public network reader.

Example tool arguments:

```json
{"name":"search_events","arguments":{"query":"manufacturing","from":"2026-10-13","through":"2026-11-01","limit":20}}
```

```json
{"name":"search_jobs","arguments":{"sector":"manufacturing","limit":20}}
```

These are examples of tool-call payloads, not claims that results exist for those criteria. Fetch an Event by the exact returned ID with `get_event`.

## Event semantics

Search matches all supplied words across public event name, family, host, venue and audience. It returns only explicitly recorded calendar dates, deduplicated and sorted, in the inclusive requested range. Past lower bounds clamp to the current date in `America/New_York`. Invalid dates, reversed ranges and limits outside 1–50 are rejected. Default limit is 20; truncation is explicit and callers can narrow the range. This first version does not offer cursors.

Cancelled, postponed, closed, inactive, archived, stale and past records are excluded. Recurring cadence text is not expanded into imaginary dates. A date is not evidence of a particular start time or remaining capacity. Missing/expired IDs return `event: null`.

Events still come from the curated source artifact. The adapter rebuilds the existing publication projection at request time so a long-lived server and UTC midnight do not determine Buffalo's current date. Rebuilding is not re-observing the source: original review timestamps remain intact, `queriedAt` is separate and `liveRevalidated` is false. Source health describes processing of that snapshot, not a fresh network check. Automatic collection is tracked in #44.

## Privacy, compatibility and remaining hardening

Only enumerated public fields cross the new Event boundary. Tools do not register attendees, contact organizers, submit applications or expose cohort rosters. Public queries should contain non-identifying criteria. Individual tool annotations and descriptions carry the same read-only boundary as their domain behavior.

Transport and rate-limit behavior are retained. Public HTTP Origin validation, payload bounds, abusive-input handling, source failures and host compatibility still require explicit release verification; this composition change is not a blanket security certification. Do not enable protected commands to simplify client setup.

No new dependency, database, paid model call or public route family is needed for the new deterministic Event reads. Existing natural-language discovery may use its configured interpreter and has separate operating costs.

## Verify

Run the focused commands in [Contributing](../../CONTRIBUTING.md), then the full repository release gate. `publicServer.test.ts` exercises the actual HTTP handler and MCP SDK with synthetic Event data and a publication-safe reader. It checks tool count, legacy Jobs parity, Event calls, invalid input and absence of private mutations. The standalone Node suite covers calendar, status, provenance and field-selection edge cases.
