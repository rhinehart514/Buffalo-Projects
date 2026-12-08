import { PUBLIC_SITE_URL } from "@/lib/publicPages";

/**
 * How an agent reaches a builder's work: one hosted URL and one key, nothing
 * to install. The settings page, the agent key sheet and /developers all show
 * these snippets, so they read the same everywhere.
 */
export const AGENT_MCP_URL = `${PUBLIC_SITE_URL}/api/agent/mcp`;

/** An account key from Sources; an agent key from a project's agents. */
export const ACCOUNT_KEY_PLACEHOLDER = "bp_your_key";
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

/** The same tools run locally with Node, for clients that only start commands. */
export function localSnippet(key: string): ConnectSnippet {
  return {
    client: "Local server (needs Node)",
    code: JSON.stringify(
      {
        mcpServers: {
          buffalo: {
            command: "npx",
            args: ["-y", "buffalo-projects-mcp@latest"],
            env: {
              BUFFALO_TOKEN: key,
              BUFFALO_BASE_URL: PUBLIC_SITE_URL,
              BUFFALO_PROJECT_RECORD: "1",
            },
          },
        },
      },
      null,
      2,
    ),
  };
}

/** Hosted first; the local server last. */
export function connectSnippets(key: string): readonly ConnectSnippet[] {
  return [...hostedSnippets(key), localSnippet(key)];
}
