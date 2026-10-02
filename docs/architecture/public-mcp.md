# Public MCP

`https://buffaloprojects.com/mcp` is the one URL to give an AI client. It is accountless, read-only and stateless Streamable HTTP. New tools require merge, passing checks and verified deployment before they can be described as live.

## Endpoint map

| Endpoint or package | Intended use | Authority |
| --- | --- | --- |
| `/mcp` | Canonical public discovery; this change adds Jobs and Event read tools | Accountless, rate-limited, public projections only |
| `/api/jobs/mcp` | Compatible Jobs-only remote endpoint | Accountless; optional organization-key attribution/fair-use limits remain unchanged |
| `/api/mcp` | Existing organization Discovery service | Organization bearer key required; not a public alias |
| `/network-mcp` | Future protected network operations | Default OAuth adapter and command service absent; intentionally unavailable |
| `apps/mcp`, `apps/cli` | Builder project/work continuity | Local/owner-authorized access, not accountless publication |
| `buffalo-projects-tools` | Separate public job-application MCP | Local candidate state and host-mediated action; not this transport |

Advertise only `/mcp`. The Jobs-only and Events-only endpoints stay for existing integrations. Do not present local stdio configuration as working in a browser-hosted assistant. Host subscriptions and capabilities are separate from Buffalo access.

`POST` carries protocol requests. `GET` and `DELETE` return 405 on the existing stateless public endpoint; a browser GET is not a health check. `OPTIONS` returns 204. Private network writes are not enabled by this change.

## Connect a client

The [developers page](https://buffaloprojects.com/developers#connect) renders these steps from `getSiteUrl()`. No client needs a key.

| Client | Setup |
| --- | --- |
| Claude (claude.ai, Claude Desktop) | Customize → Connectors → Add custom connector, paste the URL. Connectors added on claude.ai also appear in Claude Desktop; requests come from Anthropic's servers, not the user's machine. |
| Claude Code | `claude mcp add --transport http buffalo https://buffaloprojects.com/mcp` |
| ChatGPT | Settings → Security and login → Developer mode, then create a developer-mode app with the URL and "No authentication". Availability depends on account and workspace policy; see the [official setup guide](https://developers.openai.com/plugins/deploy/connect-chatgpt). |
| Cursor | "Add to Cursor" deeplink `cursor://anysphere.cursor-deeplink/mcp/install?name=buffalo&config=<base64 of {"url":"…/mcp"}>`, or `{"mcpServers":{"buffalo":{"url":"https://buffaloprojects.com/mcp"}}}` in `~/.cursor/mcp.json`. |
| VS Code | `{"servers":{"buffalo":{"type":"http","url":"https://buffaloprojects.com/mcp"}}}` in `.vscode/mcp.json`, or MCP: Add Server → HTTP. |

Client behavior this endpoint relies on (checked 2026-09-29 against production and in `remoteClients.test.ts`):

- Hosted connectors (Claude, ChatGPT) call from their servers without an `Origin` header, which is admitted. A browser page with an unlisted `Origin` gets 403, as the transport spec requires; add trusted origins with `BUFFALO_MCP_ALLOWED_ORIGINS`.
- Clients send `initialize` and `notifications/initialized` (202), then `tools/list` and `tools/call` as independent POSTs. No session ID is issued. The SDK client's optional `GET` stream receives 405 and continues without it.
- A client speaking protocol `2026-07-28` receives a 400 with a legacy (`-32000`) JSON-RPC error and falls back to `initialize`, per that revision's backward-compatibility rules. Supported versions are those of `@modelcontextprotocol/sdk` 1.29.0 (through `2025-11-25`).
- The URL must be the apex host. `www.buffaloprojects.com/mcp` and `/mcp/` answer 308, and Claude warns against registering a redirecting URL.
- Tool names fit Claude's `^[a-zA-Z0-9_-]{1,64}$` and Cursor's 60-character server-plus-tool limit, and every tool is annotated `readOnlyHint`, so ChatGPT does not ask for write confirmation.
- ChatGPT developer mode does not need `search`/`fetch` tools. ChatGPT deep research and company knowledge still require tools with exactly those names and schemas, which this server does not provide.
- Rate limiting is per client IP. Hosted connectors share their provider's egress addresses, so a low `RATE_LIMIT_MAX_REQUESTS` throttles every user of that provider together.

Account-specific tools, such as saved job searches, require an OAuth authorization server so that hosted clients can act as a person. That is deferred; `/network-mcp` shows the fail-closed shape.

## MCP Registry

`server.json` at the repository root describes this remote for the [official MCP Registry](https://registry.modelcontextprotocol.io) (schema `2025-12-11`, namespace `com.buffaloprojects`). It is not published. Publishing needs `mcp-publisher login dns --domain buffaloprojects.com` (an apex TXT record) or `login http` (a `/.well-known/mcp-registry-auth` file), then `mcp-publisher publish`. Bump `version` for each metadata change.

## Public tools

The eight existing public tools are preserved: `find_what_matters`, `network_find_organization`, `network_get_organization`, `network_list_organization_activity`, `network_get_space`, `network_list_public_cohorts`, `network_get_public_cohort`, and `network_resolve_canonical_identity`.

The same three Jobs tool registrations now also compose into `/mcp`: `search_jobs`, `get_job`, `list_job_sources`. Their argument schemas and output shapes remain compatible with the [Jobs-only endpoint](../jobs-mcp.md).

The three Events tools, `search_events`, `get_event` and `list_event_sources`, are the same registrations served by the Events-only endpoint `/api/events/mcp` (`src/services/eventsMcpService.ts`). Build tools (`list_project_asks`, `get_project_ask`, `list_weekly_outputs`, `get_weekly_output`, `list_project_exhibits`, `get_project_exhibit`) add public build records, so the combined server advertises twenty read tools. Intelligence tools are registered only when `BUFFALO_INTELLIGENCE_ENABLED=1`. Existing network resource templates remain with the public network reader.

Example tool arguments:

```json
{"name":"search_events","arguments":{"query":"manufacturing","from":"2026-10-13","to":"2026-11-01","limit":20}}
```

```json
{"name":"search_jobs","arguments":{"sector":"manufacturing","limit":20}}
```

These are examples of tool-call payloads, not claims that results exist for those criteria. Fetch an Event by the exact returned ID with `get_event`.

## Event semantics

Events come from the published Events snapshot built by `scripts/refresh-events.ts` and `src/events/pipeline.ts` (feeds, page extraction and Jev relevance, dedupe and builder-fit decisions). Search uses the shared `searchEvents` API from `src/events/search.ts`, the same one the map uses. Every query word must match the event's name, family, type, host, venue, audience or place. Results are soonest occurrence first inside the inclusive `from`/`to` window; `from` defaults to today. Limits are 1–50 (default 10) with `offset` pagination. Reads never re-fetch the organizer; `checkedAt` and `sourceUrl` stay with every event, and `list_event_sources` reports the snapshot's source runs and feeds.

## Privacy, compatibility and remaining hardening

Only enumerated public fields cross the new Event boundary. Tools do not register attendees, contact organizers, submit applications or expose cohort rosters. Public queries should contain non-identifying criteria. Individual tool annotations and descriptions carry the same read-only boundary as their domain behavior.

Transport and rate-limit behavior are retained. Payload bounds, abusive-input handling and source failures still require explicit release verification; the client checks above are not a blanket security certification. Do not enable protected commands to simplify client setup.

No new dependency, database, paid model call or public route family is needed for the deterministic Event reads. Existing natural-language discovery may use its configured interpreter and has separate operating costs.

## Verify

Run the focused commands in [Contributing](../../CONTRIBUTING.md), then the full repository release gate. `publicServer.test.ts` exercises the actual HTTP handler and MCP SDK with a synthetic Events snapshot and a publication-safe reader. It checks tool count, Jobs-only and Events-only parity, invalid input and absence of private mutations.
