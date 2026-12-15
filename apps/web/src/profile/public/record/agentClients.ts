import { AGENT_MCP_URL } from "@/projectRecord/connect";

/**
 * How an agent app reaches Buffalo Projects: one address and a sign-in
 * from the app, no key to paste. Every
 * setup list on the site (/developers, /chatgpt, Agents, a project's
 * agent pane) renders from here, so the steps and the server name
 * (`buffalo`) never drift apart.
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

/** The name every client is told to give the server. */
export const SERVER_NAME = "buffalo";

/** Cursor's MCP install link: the server's mcp.json entry, base64 (cursor.com/docs/mcp/install-links). */
export function cursorInstallLink(url: string): string {
  const config = globalThis.btoa(JSON.stringify({ url }));
  return `cursor://anysphere.cursor-deeplink/mcp/install?name=${SERVER_NAME}&config=${encodeURIComponent(config)}`;
}

/** VS Code's MCP install link: it opens the server for review before adding it. */
export function vscodeInstallLink(url: string): string {
  return `vscode:mcp/install?${encodeURIComponent(JSON.stringify({ name: SERVER_NAME, type: "http", url }))}`;
}

/** ChatGPT's one path (Plugins, then Add custom MCP server), step by step. */
export function chatgptSteps(): readonly string[] {
  return [
    "Open ChatGPT Plugins, select +, then Add custom MCP server.",
    "Name it Buffalo Projects and paste the address.",
    "Choose sign in when ChatGPT asks, and say yes on Buffalo Projects. No account yet? You can make a free one there.",
    "Confirm the warning, then select Create as a plugin.",
    "Start a new chat, type @, and choose Buffalo Projects.",
  ];
}

/** Every call needs an account (12/15), so every app is set up to sign in. */
export function agentClients(
  url: string = AGENT_MCP_URL,
): readonly AgentClient[] {
  return [
    {
      client: "Claude",
      steps:
        "Settings → Connectors → Add custom connector. Paste the address, then Connect and sign in.",
    },
    {
      client: "ChatGPT",
      steps:
        "Plugins → + → Add custom MCP server. Paste the address, then sign in when it asks.",
    },
    {
      client: "Claude Code",
      steps: "Run this, then /mcp to sign in.",
      code: `claude mcp add --transport http ${SERVER_NAME} ${url}`,
    },
    {
      client: "Codex",
      steps: "Run both: the second opens the browser to sign in.",
      code: `codex mcp add ${SERVER_NAME} --url ${url} && codex mcp login ${SERVER_NAME}`,
    },
    {
      client: "Cursor",
      steps:
        "Add it in one click, then sign in when Cursor asks. Or paste this into mcp.json.",
      code: JSON.stringify({ mcpServers: { [SERVER_NAME]: { url } } }),
      install: { label: "Add to Cursor", href: cursorInstallLink(url) },
    },
    {
      client: "VS Code",
      steps:
        "Add it in one click, then sign in when VS Code asks. Or run this.",
      code: `code --add-mcp '${JSON.stringify({ name: SERVER_NAME, type: "http", url })}'`,
      install: { label: "Add to VS Code", href: vscodeInstallLink(url) },
    },
  ];
}
