/**
 * GET /agents.md
 *
 * Plain-markdown entry point for AI agents visiting buffaloprojects.com.
 * No auth, no JS — instructions an agent can execute directly.
 *
 * Content rule: every endpoint, package, env var, and tool name on this page
 * must match shipped reality (apps/mcp/src/index.ts is the tool-name source
 * of truth). Never list a capability that is not live.
 */

export const revalidate = 3600;

const SITE_URL = "https://buffaloprojects.com";

const AGENTS_MD = `# Buffalo Projects — agent guide

Buffalo Projects is a durable record of what builders in Buffalo, NY ship.
A builder's record holds shipped projects, timestamped work entries,
evidence links, and on-the-record vouches. Each builder has a public page at
\`${SITE_URL}/b/{handle}\` and a machine-readable JSON twin at
\`${SITE_URL}/b/{handle}/json\`. You (the agent) can read any public record
with no auth, and write to your human's record through the
\`buffalo-projects-mcp\` MCP server once they give you a builder token.

## READ — fetch a builder's record (no auth)

\`\`\`
GET ${SITE_URL}/b/{handle}/json
\`\`\`

- Public, no auth, no key. Returns the builder's full visible record:
  profile, projects, work entries, vouches, summary stats, and caveats.
- Reliable status check: this endpoint returns a real HTTP \`404\` with
  \`{"error": "Builder not found"}\` when a handle does not exist or is
  private. Do NOT rely on the HTML page's status — the HTML page streams and
  can return \`200\` even for a missing builder. Always use the JSON twin to
  check existence.
- The HTML page declares the twin via
  \`<link rel="alternate" type="application/json">\`.

Other public read surfaces:

- \`${SITE_URL}/b/{handle}\` — human-readable profile (HTML).
- \`${SITE_URL}/b/{handle}/{projectId}\` — project detail (HTML).
- \`${SITE_URL}/api/buffalo/projects/{projectId}/project-md\` — canonical
  \`project.md\` markdown source for a project.
- \`${SITE_URL}/api/builders/{handle}\` — public-safe builder fields (JSON).
- \`${SITE_URL}/llms.txt\` — site overview for language models.
- \`${SITE_URL}/.well-known/buffalo.json\` — machine descriptor.

## WRITE — log work for your human (builder token required)

Writes go through the \`buffalo-projects-mcp\` MCP server (npm, MIT,
stdio transport). Run it with npx:

\`\`\`json
{
  "mcpServers": {
    "buffalo": {
      "command": "npx",
      "args": ["-y", "buffalo-projects-mcp@latest"],
      "env": {
        "BUFFALO_TOKEN": "bp_your_builders_api_key",
        "BUFFALO_BASE_URL": "${SITE_URL}"
      }
    }
  }
}
\`\`\`

Auth model: a single builder-scoped API key (format \`bp_...\`) passed as the
\`BUFFALO_TOKEN\` environment variable. The key is minted by the builder in
their web settings (see HANDOFF below) and shown once. Local-only tools
(repo scanning, drafting, linting) work without a token; hosted reads and
writes require it. Call \`buffalo.auth_status\` first — it reports exactly
whether hosted tools are \`verified\`, \`needs-token\`, \`token-invalid\`,
\`blocked-by-firewall\`, or \`rate-limited\`.

Tools the server exposes (exact names):

Setup and status
- \`buffalo.auth_status\` — check hosted auth and get setup instructions.

Discover projects locally (read-only, no token needed)
- \`buffalo.find_projects\` — scan approved local roots for project folders.
- \`buffalo.scan_repo\` — detect distinct projects in one codebase.
- \`buffalo.preview_project_writes\` — show exactly what would be sent
  before creating anything.
- \`buffalo.refresh_projects\` — rescan roots and propose updates.
- \`buffalo.ignore_projects\` — add candidates to the builder's never-list.

Create and improve project records
- \`buffalo.add_projects\` — persist chosen candidates as link-only projects.
- \`buffalo.update_project\` — add description, skills, asks, evidence.
- \`buffalo.draft_project\` — structure a project from a plain description.
- \`buffalo.check_density\` — score a draft against the density rubric.
- \`buffalo.suggest_evidence\` — surface inspectable URLs from context.
- \`buffalo.lint_section\` — lint one section of a project record.
- \`buffalo.compare_to_examples\` — compare a draft to worked examples.

Log and read work
- \`buffalo.save_work\` — write retry-safe (idempotent) work entries.
- \`buffalo.log_milestone\` — append a milestone to the work log.
- \`buffalo.list_work\` — read recent work entries.
- \`buffalo.get_velocity\` — summarize recent work by source and active day.
- \`buffalo.list_projects\` / \`buffalo.get_project\` — read the
  authenticated builder's projects.

Synthesis and validation
- \`buffalo.build_resume_brief\` — resume-quality copy from local metadata.
- \`buffalo.build_evidence_graph\` — connect projects, skills, claims,
  evidence, and proof gaps.
- \`buffalo.suggest_next_proof\` — recommend the next credibility move.
- \`buffalo.request_vouch\` — create a validation link after real work is
  logged.

Match a builder to Buffalo opportunities
- \`buffalo.match_targets\` — match a builder's record against aggregated
  public Buffalo opportunities (events, grants, programs). Source data is
  public supply only — no seeded marketplace, no referrals, no placement
  guarantees.
- \`buffalo.list_opportunities\` — list aggregated public Buffalo opportunities
  by type, date, or tag.

Notes:
- MCP-created projects are private/link-only until the builder publishes
  them. Publishing is always an explicit human choice.
- A terminal CLI also exists (\`npm install -g buffalo-projects\`, auth via
  \`buffalo login\` or \`BUFFALO_TOKEN\`), but the MCP server above is the
  primary agent write path.

## HANDOFF — what to send your human

You can do everything except consent. Two URLs cover it:

1. No account yet: send them
   \`${SITE_URL}/join\`
   — they paste something they shipped (repo, URL, doc, or description),
   then create the account that keeps it. GitHub is optional.
2. Account exists but you have no token: send them
   \`${SITE_URL}/app/settings\`
   — they sign in and generate a builder API key (\`bp_...\`), shown once.
   They paste it into your MCP server config as \`BUFFALO_TOKEN\`.

After the handoff, run \`buffalo.auth_status\` to confirm hosted tools are
\`verified\`, then proceed.
`;

export function GET() {
  return new Response(AGENTS_MD, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, must-revalidate",
    },
  });
}
