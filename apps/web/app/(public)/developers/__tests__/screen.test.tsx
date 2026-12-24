import { render, screen, within } from "@testing-library/react";
import {
  HANDOFF_TOOL_NAMES,
  RECORD_TOOL_NAMES,
  ACCOUNT_TOOL_NAMES,
  NOW_TOOL_NAMES,
  TEAM_TOOL_NAMES,
  ROLE_TOOL_NAMES,
  WEEK_TOOL_NAMES,
} from "buffalo-projects-mcp/servers";
import { describe, expect, it } from "vitest";

import { BUILDER_TOOLS } from "../content";
import { metadata } from "../page";
import { DevelopersScreen } from "../screen";

import { JobReportReasonSchema } from "@/jobs/reports/schema";

describe("DevelopersScreen", () => {
  it("leads with the free public surfaces and a working quickstart", () => {
    render(<DevelopersScreen />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Build with Buffalo jobs and events.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/one MCP server for agents. No key and no account/),
    ).toBeInTheDocument();

    for (const name of [
      "Jobs API",
      "Buffalo Projects MCP",
      "Buffalo Jobs Data",
      "Organization API",
      "Monthly jobs reports",
    ]) {
      expect(screen.getAllByRole("link", { name }).length).toBeGreaterThan(0);
    }

    expect(screen.getByLabelText("Jobs API request").textContent).toContain(
      "https://buffaloprojects.com/api/jobs?",
    );
    expect(
      screen.getByRole("link", { name: "Open the JSON response" }),
    ).toHaveAttribute("href", "/api/jobs?limit=5");
    expect(
      screen.getByRole("link", { name: "Job record JSON Schema" }),
    ).toHaveAttribute("href", "/schemas/job.json");
  });

  it("gives accurate MCP setup for Claude Code, Claude, ChatGPT, and other clients", () => {
    render(<DevelopersScreen />);

    // One server name and one ChatGPT path, from the list every page shares.
    expect(screen.getByLabelText("Claude Code public setup").textContent).toBe(
      "claude mcp add --transport http buffalo https://buffaloprojects.com/mcp",
    );
    expect(
      JSON.parse(screen.getByLabelText("Cursor public setup").textContent!),
    ).toEqual({
      mcpServers: { buffalo: { url: "https://buffaloprojects.com/mcp" } },
    });
    expect(screen.queryByText(/buffalo-projects"?\s/u)).toBeNull();
    expect(document.body.textContent).not.toContain("Apps & Connectors");
    // Public tools need no account (12/24); sign-in is for the person's own work.
    expect(document.getElementById("mcp")!.textContent).toContain(
      "works as soon as you add it, with no account",
    );
    expect(document.body.textContent).not.toMatch(/authentication off/iu);
    expect(screen.getAllByText(/Add custom connector/).length).toBeGreaterThan(
      0,
    );
    expect(
      screen.getByRole("link", { name: "Step-by-step ChatGPT setup" }),
    ).toHaveAttribute("href", "#chatgpt");
    expect(screen.queryByText(/\/api\/(?:jobs|events)\/mcp/)).toBeNull();
    for (const tool of [
      "search_jobs",
      "get_job",
      "list_job_sources",
      "report_job_issue",
    ]) {
      expect(screen.getAllByText(tool).length).toBeGreaterThan(0);
    }
  });

  it("documents the supported Jobs API filters and response shape", () => {
    render(<DevelopersScreen />);
    const table = screen.getByRole("table", {
      name: "Jobs API query parameters",
    });
    for (const parameter of [
      "q",
      "kind",
      "sector",
      "workMode",
      "seniority",
      "payDisclosed",
      "minPay",
      "noDegreeRequired",
      "occupation",
      "skill",
      "techOnly",
      "sourceTier",
      "newSince",
      "sort",
      "limit",
      "cursor",
    ]) {
      expect(within(table).getByText(parameter)).toBeInTheDocument();
    }
    expect(
      screen.getByLabelText("Sample Jobs API response").textContent,
    ).toContain('"coverage"');
  });

  it("states data limits honestly and links the evidence", () => {
    render(<DevelopersScreen />);
    const limits = document.getElementById("limits")!;

    expect(
      within(limits).getByText(/fraction of all Western New York openings/),
    ).toBeInTheDocument();
    expect(
      within(limits).getByRole("link", { name: "Accuracy log" }),
    ).toHaveAttribute("href", "/methodology/jobs-and-events#accuracy");
    expect(
      within(limits).getByRole("link", { name: "Which jobs we cover" }),
    ).toHaveAttribute("href", "/methodology/jobs-and-events#coverage");
    expect(
      within(limits).getByRole("link", { name: "CC BY 4.0" }),
    ).toHaveAttribute("href", "https://creativecommons.org/licenses/by/4.0/");
    expect(within(limits).getByRole("link", { name: "terms" })).toHaveAttribute(
      "href",
      "/legal/terms",
    );
    expect(limits.textContent).toMatch(/robots\.txt/);
    expect(limits.textContent).toMatch(/at most 50 jobs/);
    expect(document.body.textContent).not.toMatch(
      /\$\d[\d,]*\s*\/\s*(?:mo|month|yr|year)|pricing|paid plan/i,
    );
  });

  it("documents the report reasons the endpoint accepts", () => {
    render(<DevelopersScreen />);
    const report = document.getElementById("report")!;
    for (const reason of JobReportReasonSchema.options) {
      expect(report.textContent).toContain(reason);
    }
    expect(report.textContent).toContain("report_job_issue");
  });

  it("keeps existing-account adapters without linking the private repository", () => {
    render(<DevelopersScreen />);

    expect(
      screen.getByRole("heading", { name: "Your account and your work." }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/\/b\/\{handle\}\/json/)).toBeNull();
    // The CLI signs in with login (there is no `buffalo auth`), and the
    // npm copy is an older build, so no install line points at it.
    expect(screen.getByLabelText("CLI sign-in").textContent).toBe(
      "buffalo login\nbuffalo setup",
    );
    expect(document.body.textContent).not.toMatch(/buffalo auth|npm install/u);
    for (const spec of [/\bContract\b/u, /Current scope/u, /AI assistant/u]) {
      expect(document.body.textContent).not.toMatch(spec);
    }
    // The builder MCP is hosted only: no package to install.
    expect(screen.queryByText(/buffalo-projects-mcp/)).toBeNull();
    expect(document.querySelector('a[href*="github.com"]')).toBeNull();
    expect(screen.queryByText("buffalo.check_density")).not.toBeInTheDocument();

    for (const example of document.querySelectorAll("pre")) {
      expect(example).toHaveAttribute("tabindex", "0");
    }
    for (const id of [
      "auth",
      "boundary",
      "cli",
      "install",
      "mcp-prompts",
      "mcp-tools",
      "resources",
      "quickstart",
      "mcp",
      "jobs-api",
      "report",
      "organizations",
      "limits",
    ]) {
      expect(document.getElementById(id)).toBeInTheDocument();
    }
  });

  it("leads the builder MCP with one address agents sign in to, and a key only as the fallback", () => {
    render(<DevelopersScreen />);
    const section = document.getElementById("builder-mcp")!;
    const url = "https://buffaloprojects.com/api/agent/mcp";

    expect(section.textContent).toContain("sign in when it asks");
    // Signing in first: the address alone, no header.
    expect(
      within(section).getByLabelText("Claude Code setup").textContent,
    ).toBe(`claude mcp add --transport http buffalo ${url}`);
    expect(
      JSON.parse(within(section).getByLabelText("Cursor setup").textContent!),
    ).toEqual({ mcpServers: { buffalo: { url } } });
    expect(
      within(section).getByLabelText("VS Code setup").textContent,
    ).toContain(`"url":"${url}"`);
    // Then a key, for a client that can't sign in.
    expect(
      within(section).getByLabelText("Claude Code setup with a key")
        .textContent,
    ).toBe(
      `claude mcp add --transport http buffalo ${url} \\\n  --header "Authorization: Bearer bpk_your_agent_key"`,
    );
    const cursor = JSON.parse(
      within(section).getByLabelText("Cursor (mcp.json) setup with a key")
        .textContent!,
    );
    expect(cursor.mcpServers.buffalo).toEqual({
      url,
      headers: { Authorization: "Bearer bpk_your_agent_key" },
    });
    expect(
      within(section).getByLabelText(
        "Codex (~/.codex/config.toml) setup with a key",
      ).textContent,
    ).toContain(`url = "${url}"`);
    // The thirteen tools the server registers, and Stage moved only by evidence.
    expect(BUILDER_TOOLS.map((tool) => tool.name).sort()).toEqual(
      [
        ...RECORD_TOOL_NAMES,
        "buffalo.funding",
        ...TEAM_TOOL_NAMES,
        ...HANDOFF_TOOL_NAMES,
        ...ROLE_TOOL_NAMES,
        ...WEEK_TOOL_NAMES,
        ...NOW_TOOL_NAMES,
        ...ACCOUNT_TOOL_NAMES,
      ].sort(),
    );
    // The heading counts the list it heads.
    expect(
      within(section).getByRole("heading", {
        name: `${BUILDER_TOOLS.length} tools`,
      }),
    ).toBeVisible();
    const tools = within(section).getByLabelText("Builder MCP tools");
    for (const tool of BUILDER_TOOLS) {
      expect(within(tools).getByText(tool.name)).toBeVisible();
    }
    expect(section.textContent).toContain("Stage moves only on evidence");
    for (const retired of [
      /loop/iu,
      /inbox/iu,
      /hand (it|work)/iu,
      /boundar/iu,
      /buffalo work/u,
      /brief version/iu,
    ]) {
      expect(section.textContent).not.toMatch(retired);
    }
    // Hosted only: no local server that installs a stale npm package.
    expect(section.textContent).not.toContain("npx");
    expect(section.textContent).not.toContain("made under Sources");
  });

  it("is indexable as the canonical API documentation", () => {
    expect(metadata.robots).toBeUndefined();
    expect(metadata.alternates?.canonical).toBe(
      "https://buffaloprojects.com/developers",
    );
  });
});
