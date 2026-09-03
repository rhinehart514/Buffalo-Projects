# Buffalo Jobs MCP

The Buffalo Jobs MCP gives agents free, read-only access to the same published
Western New York jobs corpus used by `/jobs` and `/api/jobs`.

## Connect

Use the Streamable HTTP endpoint:

```text
https://buffaloprojects.com/api/jobs/mcp
```

Authentication is not required. Buffalo Projects may give a partner
organization a free `bd_live_...` bearer key for organization-level usage
attribution and a separate fair-use limit. The search behavior and results are
the same with or without a key.

A generic remote MCP configuration looks like:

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

Client configuration keys differ. The durable contract is the endpoint URL,
Streamable HTTP transport, and optional bearer token.

## Tool

`search_jobs` accepts non-identifying criteria:

- `query`: words from a title, employer, source, or place;
- `location`: city, region, or country text;
- `opportunityKind`, `sector`, `workMode`, and `sourceTier`;
- `minPay` paired with `compensationPeriod` when pay units matter;
- `newSince`, `limit`, and the returned pagination `cursor`.

Results include the canonical application URL, credited source, checked date,
location, disclosed compensation provenance, deadline, and coverage state.
The source remains authoritative.

## Privacy and authority

Do not send names, contact details, resumes, case notes, disability
information, immigration status, or other candidate records. The schema
rejects fields outside the search contract.

The MCP does not rank a person, confirm eligibility, contact an employer, or
submit an application. The job seeker decides whether to apply at the source.

## Protocol check

Initialize the server:

```bash
curl https://buffaloprojects.com/api/jobs/mcp \
  -H 'accept: application/json, text/event-stream' \
  -H 'content-type: application/json' \
  --data '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"jobs-check","version":"1.0.0"}}}'
```

Then call `tools/list` or `search_jobs` through any Streamable HTTP MCP client.
