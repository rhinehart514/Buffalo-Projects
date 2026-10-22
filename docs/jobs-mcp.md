# Buffalo Jobs MCP

Buffalo Jobs MCP gives agents free, read-only access to current, source-backed openings in Buffalo and Western New York. It uses the same published snapshot as the [Jobs board](https://buffaloprojects.com/jobs) and public Jobs API.

## Connect

Use this Streamable HTTP endpoint:

```text
https://buffaloprojects.com/api/jobs/mcp
```

No account or API key is required. Partners can add a Buffalo Projects organization key as a bearer token for organization-level usage attribution and a managed fair-use limit:

```http
Authorization: Bearer bd_live_your_key
```

The key is optional. Never put it in a browser bundle or commit it to source control.

For clients that use a JSON configuration, add a remote HTTP server similar to this:

```json
{
  "mcpServers": {
    "buffalo-jobs": {
      "type": "http",
      "url": "https://buffaloprojects.com/api/jobs/mcp"
    }
  }
}
```

Client configuration names vary. Use the client's Streamable HTTP or remote MCP option, not a local command or SSE URL.

## Tools

### `search_jobs`

Search active openings by words, location, opportunity kind, sector, work mode, source tier, disclosed pay, compensation period, or when they were added to Buffalo Projects. Results use cursor pagination.

Every job carries `firstSeenAt`, the time the opening first appeared in the Buffalo Projects index, and `postedAt`, the source's own posting date when it gives one. They differ when a source omits a posting date or when Buffalo Projects starts indexing an employer whose openings were posted earlier.

- `newSince` (ISO 8601 date or time): only openings whose `firstSeenAt` is after this time, whatever their `postedAt`. To check for openings added since a previous search, pass that search's `coverage.checkedAt`. It marks the snapshot the search read, so no opening is skipped while a refresh is being published and none is returned twice.
- `sort`: `newest` (the default) lists openings by `firstSeenAt`, most recent first, then by `postedAt`. `builder-fit` lists openings most relevant to builders first, then in `newest` order.

The public Jobs API (`GET /api/jobs`) accepts the same `newSince` and `sort` parameters and returns `firstSeenAt` on every job.

### `get_job`

Load one active opening by the ID returned from `search_jobs`.

### `list_job_sources`

List the sources represented in the current published snapshot, including source health and posting counts.

### `match_internships`

Rank current internships and early-career openings for one student. The student is described only with fixed options: `year`, skill tags, fields, study areas, and work modes. Unknown keys are rejected, so the tool cannot receive a name, school, contact detail, resume, or free text, and nothing is stored. Each match gives the posting words that make it an internship or early-career opening, its study area, the skills it asks for that the student picked (with the posting's own quote), and the required or preferred skills the student did not pick. See [Internships API](internships-api.md).

Every job result includes its check time, source attribution, compensation provenance, and canonical application link. The credited employer or source remains authoritative.

## Privacy and authority

Send only non-identifying search criteria. Do not send names, contact details, resumes, case notes, disability information, or immigration status.

Buffalo Jobs never applies for a role, contacts an employer, confirms eligibility, or ranks a candidate. The job seeker decides whether to apply and should confirm current details at the canonical application URL.

## Availability

The endpoint supports MCP Streamable HTTP over `POST` and metadata discovery over `GET`. Responses are not cached. General traffic is rate-limited, and optional organization keys have a rolling fair-use quota.
