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
  /** The client's own install link, which adds the server in one click. */
  readonly install?: { readonly label: string; readonly href: string };
}

/** Cursor's MCP install link: the server's mcp.json entry, base64 (cursor.com/docs/mcp/install-links). */
export function cursorInstallLink(url: string): string {
  const config = globalThis.btoa(JSON.stringify({ url }));
  return `cursor://anysphere.cursor-deeplink/mcp/install?name=buffalo&config=${encodeURIComponent(config)}`;
}

/** VS Code's MCP install link: it opens the server for review before adding it. */
export function vscodeInstallLink(url: string): string {
  return `vscode:mcp/install?${encodeURIComponent(JSON.stringify({ name: "buffalo", type: "http", url }))}`;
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
      steps:
        "Add it in one click, then sign in when Cursor asks. Or paste this into mcp.json.",
      code: JSON.stringify({ mcpServers: { buffalo: { url } } }),
      install: { label: "Add to Cursor", href: cursorInstallLink(url) },
    },
    {
      client: "VS Code",
      steps:
        "Add it in one click, then sign in when VS Code asks. Or run this.",
      code: `code --add-mcp '${JSON.stringify({ name: "buffalo", type: "http", url })}'`,
      install: { label: "Add to VS Code", href: vscodeInstallLink(url) },
    },
  ];
}
