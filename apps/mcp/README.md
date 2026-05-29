# buffalo-projects-mcp

The Buffalo Projects MCP server. Lets an AI co-pilot (Claude Code, etc.) scan a
codebase, add projects, and keep a builder's public Buffalo work page current.

Free and open source (MIT). Pairs with the hosted Buffalo API.

## Use with Claude Code

Add to your MCP server config (e.g. `.mcp.json` or Claude Code settings):

```json
{
  "mcpServers": {
    "buffalo": {
      "command": "npx",
      "args": ["-y", "buffalo-projects-mcp"],
      "env": {
        "BUFFALO_TOKEN": "bp_your_api_key",
        "BUFFALO_BASE_URL": "https://buffaloprojects.com"
      }
    }
  }
}
```

Mint a `bp_` API key from your Buffalo workspace settings. The co-pilot reads
your codebase with its own file tools; the Buffalo tools structure and persist
what you choose.

## Tools

- `buffalo.scan_repo` — detect distinct projects in a codebase (read-only)
- `buffalo.add_projects` — add chosen candidates as link-only projects
- `buffalo.update_project` — add detail (description, skills, ask, evidence)
- `buffalo.draft_project` — structure a project from a description
- `buffalo.log_milestone` / `buffalo.save_work` — append to the work log
- `buffalo.suggest_evidence` — surface inspectable URLs from context
- `buffalo.list_projects` / `buffalo.get_project` — read the account

It reflects what a builder has built; it does **not** score the quality of the
work. New projects are created link-only — publishing is always explicit.

## Run directly

```bash
BUFFALO_TOKEN=bp_... BUFFALO_BASE_URL=https://buffaloprojects.com npx buffalo-projects-mcp
```

Speaks MCP over stdio. Requires Node 18+.

## License

MIT — see [LICENSE](./LICENSE).
