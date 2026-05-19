# Buffalo Discovery MCP

Buffalo Discovery exposes a hosted MCP-compatible endpoint at:

```text
POST /api/mcp
Authorization: Bearer <org-api-key>
Content-Type: application/json
```

Organization API keys are issued from `/discover/signup` and can be regenerated
from `/discover/dashboard`.

## Methods

### `tools/list`

Lists the discovery tools available to an authenticated organization.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/list"
}
```

### `tools/call`

Calls a discovery tool. Results only include builders who opted into discovery
for the authenticated organization's type.

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "search_builders",
    "arguments": {
      "query": "React founders with live demos and user traction",
      "limit": 10
    }
  }
}
```

## Tools

- `search_builders`: natural-language or structured search across consenting
  builder proof.
- `get_builder`: returns a consent-aware builder profile by handle, including
  public projects and vouches.
- `get_project`: returns one public project for a discoverable builder.

## Direct Tool Calls

For simple integrations that do not speak JSON-RPC yet, the endpoint also
accepts:

```json
{
  "tool": "search_builders",
  "arguments": {
    "query": "CS students graduating 2027 with shipped products"
  }
}
```
