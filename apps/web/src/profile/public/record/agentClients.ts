import { AGENT_MCP_URL } from "@/projectRecord/connect";

/**
 * How a builder's own agent reaches their projects: one address, signed in
 * from the agent, no key to paste. Each client gets the one line it needs.
 */
export interface AgentClient {
  readonly client: string;
  /** Where to click, for clients set up in their own settings. */
  readonly steps?: string;
  /** What to paste or run, for clients set up by a command or a file. */
  readonly code?: string;
}

export function agentClients(
  url: string = AGENT_MCP_URL,
): readonly AgentClient[] {
  return [
    {
      client: "Claude",
      steps:
        "Settings → Connectors → Add custom connector. Paste the address, then Connect.",
    },
    {
      client: "ChatGPT",
      steps:
        "Settings → Apps & Connectors → Create. Paste the address, then sign in.",
    },
    {
      client: "Claude Code",
      steps: "Run this, then /mcp to sign in.",
      code: `claude mcp add --transport http buffalo ${url}`,
    },
    {
      client: "Codex",
      steps: "Run both: the second opens the browser to sign in.",
      code: `codex mcp add buffalo --url ${url} && codex mcp login buffalo`,
    },
    {
      client: "Cursor",
      code: JSON.stringify({ mcpServers: { buffalo: { url } } }),
    },
    {
      client: "VS Code",
      code: `code --add-mcp '${JSON.stringify({ name: "buffalo", type: "http", url })}'`,
    },
  ];
}
