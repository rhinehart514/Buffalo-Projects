import { render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import cliPackage from "../../../../../cli/package.json";
import mcpPackage from "../../../../../mcp/package.json";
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
      screen.getByText(/no account or API key is needed/),
    ).toBeInTheDocument();

    for (const name of [
      "Jobs API",
      "Jobs MCP",
      "Events MCP",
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

    expect(screen.getByLabelText("Claude Code commands").textContent).toContain(
      "claude mcp add --transport http buffalo-jobs https://buffaloprojects.com/api/jobs/mcp",
    );
    expect(
      screen.getByLabelText("Generic MCP configuration").textContent,
    ).toContain('"type": "http"');
    expect(screen.getByText(/Add custom connector/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Step-by-step ChatGPT setup" }),
    ).toHaveAttribute("href", "/chatgpt");
    expect(
      screen.getAllByText("https://buffaloprojects.com/api/events/mcp").length,
    ).toBeGreaterThan(0);
    for (const tool of ["search_jobs", "get_job", "list_job_sources"]) {
      expect(screen.getAllByText(tool).length).toBeGreaterThan(0);
    }
  });

  it("documents every Jobs API parameter the route accepts", () => {
    render(<DevelopersScreen />);
    const table = screen.getByRole("table", {
      name: "Jobs API query parameters",
    });
    const routeSource = readFileSync(
      join(process.cwd(), "src/jobs/restSearch.ts"),
      "utf8",
    );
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
      expect(routeSource).toContain(`"${parameter}"`);
    }
    expect(routeSource).toContain("const MAX_LIMIT = JOB_SEARCH_MAX_LIMIT;");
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
    expect(screen.getByText(/GET \/b\/\{handle\}\/json/)).toBeInTheDocument();
    expect(screen.getAllByText(/buffalo --help/).length).toBeGreaterThan(0);
    expect(
      screen.getByRole("link", { name: `${cliPackage.name} on npm` }),
    ).toHaveAttribute(
      "href",
      `https://www.npmjs.com/package/${cliPackage.name}`,
    );
    expect(
      screen.getByRole("link", { name: `${mcpPackage.name} on npm` }),
    ).toHaveAttribute(
      "href",
      `https://www.npmjs.com/package/${mcpPackage.name}`,
    );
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
      "json",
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

  it("is indexable as the canonical API documentation", () => {
    expect(metadata.robots).toBeUndefined();
    expect(metadata.alternates?.canonical).toBe(
      "https://buffaloprojects.com/developers",
    );
  });
});
