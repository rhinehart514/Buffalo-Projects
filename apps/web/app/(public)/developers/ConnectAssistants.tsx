import type { ReactNode } from "react";

import { getSiteUrl } from "@/utils/env";

/** Cursor's documented install link: base64 of the server's mcp.json entry. */
export function cursorInstallLink(mcpUrl: string): string {
  const config = Buffer.from(JSON.stringify({ url: mcpUrl })).toString(
    "base64",
  );
  return `cursor://anysphere.cursor-deeplink/mcp/install?name=buffalo&config=${encodeURIComponent(config)}`;
}

function Snippet({ label, children }: { label: string; children: string }) {
  return (
    <pre
      tabIndex={0}
      aria-label={label}
      className="mt-3 overflow-x-auto whitespace-pre-wrap break-words rounded-lg border border-border p-4 text-sm leading-relaxed"
    >
      <code>{children}</code>
    </pre>
  );
}

function Client({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="min-w-0 border-t border-border pt-6">
      <h3 className="text-[17px] font-semibold text-foreground">{title}</h3>
      <div className="mt-2 max-w-[66ch] text-[14px] leading-[1.6] text-foreground-secondary">
        {children}
      </div>
    </article>
  );
}

export function ConnectAssistants() {
  const mcpUrl = `${getSiteUrl()}/mcp`;
  const cursorConfig = JSON.stringify(
    { mcpServers: { buffalo: { url: mcpUrl } } },
    null,
    2,
  );
  const vscodeConfig = JSON.stringify(
    { servers: { buffalo: { type: "http", url: mcpUrl } } },
    null,
    2,
  );

  return (
    <section id="connect" className="border-b border-border">
      <div className="mx-auto max-w-[1040px] px-6 py-14 md:px-10 md:py-18">
        <p className="eyebrow">MCP</p>
        <h2 className="mt-5 max-w-[26ch] text-[28px] font-semibold leading-[1.12] sm:text-[36px]">
          Connect Buffalo to the AI tools you already use.
        </h2>
        <p className="mt-5 max-w-[66ch] text-[15px] leading-[1.65] text-foreground-secondary">
          One server URL gives an assistant read-only access to Buffalo and
          Western New York jobs, events, Organizations, and public build
          records. No sign-in or key is needed. Every result keeps its source
          link so people can confirm details with the employer or organizer.
        </p>
        <Snippet label="Buffalo MCP server URL">{mcpUrl}</Snippet>

        <div className="mt-10 grid gap-8 md:grid-cols-2">
          <Client title="Claude">
            <p>
              On claude.ai or in Claude Desktop, open Customize, then
              Connectors. Choose Add custom connector, paste the URL, and select
              Add. The connector is available in every Claude app signed in to
              the same account.
            </p>
          </Client>
          <Client title="Claude Code">
            <Snippet label="Claude Code command">{`claude mcp add --transport http buffalo ${mcpUrl}`}</Snippet>
          </Client>
          <Client title="ChatGPT">
            <p>
              In Settings, open Security and login and turn on Developer mode.
              Then create a developer-mode app with the URL and choose No
              authentication. Availability depends on your account and workspace
              policy. See the{" "}
              <a
                className="underline underline-offset-4"
                href="https://developers.openai.com/plugins/deploy/connect-chatgpt"
              >
                OpenAI setup guide
              </a>
              .
            </p>
          </Client>
          <Client title="Cursor">
            <p>
              <a
                className="underline underline-offset-4"
                href={cursorInstallLink(mcpUrl)}
              >
                Add to Cursor
              </a>
              , or add this to <code>~/.cursor/mcp.json</code>:
            </p>
            <Snippet label="Cursor configuration">{cursorConfig}</Snippet>
          </Client>
          <Client title="VS Code">
            <p>
              Add this to <code>.vscode/mcp.json</code>, or run MCP: Add Server
              and choose HTTP:
            </p>
            <Snippet label="VS Code configuration">{vscodeConfig}</Snippet>
          </Client>
          <Client title="Other clients">
            <p>
              Use the URL with the Streamable HTTP transport. Tool descriptions
              and schemas come from the server, so the connected client always
              has the current reference.
            </p>
          </Client>
        </div>
      </div>
    </section>
  );
}
