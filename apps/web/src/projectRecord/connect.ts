import { PUBLIC_SITE_URL } from "@/lib/publicPages";

/**
 * How an agent reaches a builder's work: one hosted URL and one key, nothing
 * to install. The settings page, the agent key sheet and /developers all show
 * these snippets, so they read the same everywhere.
 */
export const AGENT_MCP_URL = `${PUBLIC_SITE_URL}/api/agent/mcp`;

/** An agent key from Settings, under Your agents. */
export const AGENT_KEY_PLACEHOLDER = "bpk_your_agent_key";

export interface ConnectSnippet {
  readonly client: string;
  readonly code: string;
}

export function claudeCodeCommand(key: string): string {
  return `claude mcp add --transport http buffalo ${AGENT_MCP_URL} \\
  --header "Authorization: Bearer ${key}"`;
}

/** The hosted server: an address and a key, nothing to install. */
export function hostedSnippets(key: string): readonly ConnectSnippet[] {
  return [
    { client: "Claude Code", code: claudeCodeCommand(key) },
    {
      client: "Cursor (mcp.json)",
      code: JSON.stringify(
        {
          mcpServers: {
            buffalo: {
              url: AGENT_MCP_URL,
              headers: { Authorization: `Bearer ${key}` },
            },
          },
        },
        null,
        2,
      ),
    },
    {
      client: "Codex (~/.codex/config.toml)",
      code: `[mcp_servers.buffalo]
url = "${AGENT_MCP_URL}"
http_headers = { Authorization = "Bearer ${key}" }`,
    },
  ];
}
