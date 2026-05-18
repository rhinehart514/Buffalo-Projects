# @buffalo/mcp-server

Build-side MCP server for Buffalo project capture.

This package exposes agent-facing tools, resources, and prompts over stdio while
keeping publishing and sync as deliberate human actions outside the MCP surface.
It shares project primitives with the CLI through `@buffalo/core`,
`@buffalo/schema`, `@buffalo/density`, and `@buffalo/projectmd`.

## Tools

- `buffalo.draft_project`
- `buffalo.check_density`
- `buffalo.suggest_evidence`
- `buffalo.log_milestone`
- `buffalo.lint_section`
- `buffalo.compare_to_examples`
- `buffalo.list_projects`
- `buffalo.get_project`

All tool outputs are structured JSON text so agents can inspect gaps,
suggestions, and drafts without scraping prose.
Hosted read tools use `BUFFALO_BASE_URL` and `BUFFALO_TOKEN` by default, or
explicit `baseUrl` and `token` tool inputs.

## Resources

- `buffalo://schema/project`
- `buffalo://templates/{type}`
- `buffalo://examples/{type}`
- `buffalo://rubric`

## Prompts

- `buffalo:intake`
- `buffalo:post-hackathon`
- `buffalo:prep-for-recruiter`
- `buffalo:weekly-update`

## Local Verification

```bash
pnpm --filter @buffalo/mcp-server smoke
```

Do not make this package depend on Next.js route handlers or hosted-only
Firebase credentials.
