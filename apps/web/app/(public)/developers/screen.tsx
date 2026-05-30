"use client";

import Link from "next/link";

import { Button, Surface } from "@/components/ui-next";

const MCP_CONFIG = `// ~/.claude/mcp.json
{
  "mcpServers": {
    "buffalo": {
      "url": "https://buffaloprojects.com/api/mcp"
    }
  }
}`;

const RESOURCES: { uri: string; description: string }[] = [
  {
    uri: "buffalo://schema/project",
    description: "Zod-derived JSON schema for a project record.",
  },
  {
    uri: "buffalo://templates/{type}",
    description: "Starter project.md templates by track.",
  },
  {
    uri: "buffalo://examples/{type}",
    description: "Worked examples of shipped projects by track.",
  },
  {
    uri: "buffalo://rubric",
    description: "Density-scoring rubric used to grade builder pages.",
  },
];

export function DevelopersScreen() {
  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-[1100px] px-6 pb-24 pt-20 md:px-10 md:pt-28">
        {/* Hero */}
        <section className="max-w-[720px]">
          <p className="eyebrow">Developers</p>
          <h1 className="mt-4 text-balance text-[40px] font-semibold leading-[1.04] tracking-normal text-foreground sm:text-[52px]">
            Buffalo Projects, machine-readable.
          </h1>
          <p className="mt-5 max-w-[600px] text-[15.5px] leading-[1.6] text-foreground-secondary md:text-[17px]">
            An MCP server and a JSON profile alternate-link on every page. Wire
            builder and project metadata into Claude, Cursor, or your own tools.
            A terminal CLI opens Monday, June 1.
          </p>
        </section>

        {/* MCP */}
        <section className="mt-16 grid gap-10 border-t border-border pt-12 md:grid-cols-[0.45fr_1fr] md:gap-16">
          <div>
            <p className="eyebrow">MCP server</p>
            <h2 className="mt-4 text-[22px] font-semibold leading-[1.15] tracking-normal text-foreground sm:text-[26px]">
              Add Buffalo Projects to your agent.
            </h2>
            <p className="mt-4 max-w-[40ch] text-[14px] leading-[1.6] text-foreground-secondary">
              Drop the server into your MCP client config. Claude, Cursor, and
              any MCP-compatible host will pick it up. The endpoint is
              authenticated when you bring an API key.
            </p>
          </div>
          <Surface
            as="pre"
            variant="panel"
            radius="lg"
            padding="lg"
            className="overflow-x-auto font-mono text-[12.5px] leading-[1.65] text-foreground-secondary md:text-[13.5px]"
          >
            {MCP_CONFIG}
          </Surface>
        </section>

        {/* CLI — opens Monday, June 1 */}
        <section className="mt-16 grid gap-10 border-t border-border pt-12 md:grid-cols-[0.45fr_1fr] md:gap-16">
          <div>
            <p className="eyebrow">CLI</p>
            <h2 className="mt-4 text-[22px] font-semibold leading-[1.15] tracking-normal text-foreground sm:text-[26px]">
              Drive Buffalo Projects from the terminal.
            </h2>
            <p className="mt-4 max-w-[40ch] text-[14px] leading-[1.6] text-foreground-secondary">
              Scan a repo for projects, log work, and push straight from your
              shell. Until it lands, your AI co-pilot does the same over MCP.
            </p>
          </div>
          <Surface
            variant="panel"
            radius="lg"
            padding="lg"
            className="flex items-center gap-3 text-[14px] text-foreground-secondary"
          >
            <span className="rounded-full border border-border px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-foreground-tertiary">
              Coming soon
            </span>
            <span>Use the MCP server above in the meantime.</span>
          </Surface>
        </section>

        {/* Resources */}
        <section className="mt-16 border-t border-border pt-12">
          <p className="eyebrow">MCP resources</p>
          <h2 className="mt-4 text-[22px] font-semibold leading-[1.15] tracking-normal text-foreground sm:text-[26px]">
            What the server exposes.
          </h2>
          <Surface
            variant="panel"
            radius="lg"
            padding="md"
            className="mt-6 divide-y divide-border"
          >
            {RESOURCES.map((resource) => (
              <div
                key={resource.uri}
                className="grid grid-cols-1 gap-2 py-4 first:pt-2 last:pb-2 md:grid-cols-[320px_1fr] md:gap-8"
              >
                <code className="font-mono text-[12.5px] text-foreground md:text-[13px]">
                  {resource.uri}
                </code>
                <p className="text-[13.5px] leading-[1.55] text-foreground-secondary">
                  {resource.description}
                </p>
              </div>
            ))}
          </Surface>
        </section>

        {/* JSON profile */}
        <section className="mt-16 grid gap-10 border-t border-border pt-12 md:grid-cols-[0.45fr_1fr] md:gap-16">
          <div>
            <p className="eyebrow">JSON profile</p>
            <h2 className="mt-4 text-[22px] font-semibold leading-[1.15] tracking-normal text-foreground sm:text-[26px]">
              Every page has a structured twin.
            </h2>
            <p className="mt-4 max-w-[40ch] text-[14px] leading-[1.6] text-foreground-secondary">
              Each page links an alternate JSON document agents can consume
              directly. The schema matches what the MCP and CLI return.
            </p>
          </div>
          <Surface
            as="pre"
            variant="panel"
            radius="lg"
            padding="lg"
            className="overflow-x-auto font-mono text-[12.5px] leading-[1.65] text-foreground-secondary md:text-[13.5px]"
          >
            {"GET /b/{handle}\n"}
            {'<link rel="alternate" type="application/json"\n'}
            {'      href="/b/{handle}/json" />'}
          </Surface>
        </section>

        {/* CTA */}
        <section className="mt-16 flex flex-wrap items-center gap-3 border-t border-border pt-12">
          <Button asChild size="lg">
            <Link href="/join">Show your work</Link>
          </Button>
        </section>
      </div>
    </div>
  );
}
