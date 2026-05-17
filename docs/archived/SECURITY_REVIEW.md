# Archived Docs Security Review

This note records the cleanup review for archived operational documents. The
archive is historical context, not current setup guidance.

## Reviewed Areas

- Archived Firebase, production, monitoring, DNS, MCP, governance, and testing
  guides.
- Current docs that mention environment variables or deployment setup.
- Root and app environment examples.

## Scan Focus

The review looked for:

- real-looking API keys, OAuth tokens, webhook secrets, private keys, and bearer
  tokens
- service account private key blocks
- hardcoded passwords
- sensitive personal contact details
- archived docs that could be mistaken for current credential setup guidance

## Finding

No live credential values were found in the reviewed docs. The remaining
credential-like strings are placeholders, examples, or environment-variable
names.

The archived operational docs still include old setup instructions and old
path/package assumptions, so contributors should use the current root docs and
`docs/` runbooks instead.

## Current Source Of Truth

- Security reporting: `SECURITY.md`
- Local setup: `docs/DEVELOPMENT_GUIDE.md`
- Deployment: `docs/DEPLOYMENT.md`
- Testing: `docs/TESTING.md`
- Archive policy: `docs/archived/README.md`
