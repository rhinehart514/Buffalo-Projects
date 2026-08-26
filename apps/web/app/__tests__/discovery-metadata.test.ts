import { describe, expect, it } from "vitest";

import { GET as getAgentsGuide } from "../agents.md/route";
import manifest from "../manifest";
import sitemap from "../sitemap";

describe("public discovery metadata", () => {
  it("indexes current utilities, guides, jobs, and events without noindex routes", () => {
    const entries = sitemap();

    expect(entries.some((entry) => entry.url.endsWith("/events"))).toBe(true);
    expect(entries.some((entry) => entry.url.endsWith("/jobs"))).toBe(true);
    expect(entries.some((entry) => entry.url.endsWith("/open-cohort"))).toBe(
      true,
    );
    expect(
      entries.find((entry) => entry.url.endsWith("/open-cohort"))?.lastModified,
    ).toBe("2026-08-24");
    expect(
      entries.some((entry) => entry.url.endsWith("/jobs/hiring-beta")),
    ).toBe(false);
    expect(
      entries.some((entry) => entry.url.endsWith("/guides/learn-ai-buffalo")),
    ).toBe(true);
    expect(
      entries.some((entry) =>
        entry.url.endsWith("/reports/buffalo-jobs-august-2026"),
      ),
    ).toBe(true);
    expect(
      entries.some((entry) =>
        entry.url.endsWith("/methodology/jobs-and-events"),
      ),
    ).toBe(true);
    expect(entries.some((entry) => /\/jobs\/[a-z0-9-]+$/.test(entry.url))).toBe(
      true,
    );
    expect(
      entries.some(
        (entry) =>
          /\/jobs\/(employer|location|sector)\/[a-z0-9-]+$/.test(entry.url) &&
          entry.lastModified !== undefined,
      ),
    ).toBe(true);
    expect(
      entries.some((entry) => /\/events\/[a-z0-9-]+$/.test(entry.url)),
    ).toBe(true);
    expect(entries.some((entry) => entry.lastModified !== undefined)).toBe(
      true,
    );
    expect(entries.some((entry) => entry.url.includes("/b/"))).toBe(false);
  });

  it("uses the public homepage and current discovery shortcuts", () => {
    const metadata = manifest();

    expect(metadata.start_url).toBe("/");
    expect(metadata.icons?.map((icon) => icon.src)).toEqual([
      "/icons/icon-192.png",
      "/icons/icon-512.png",
      "/icons/icon-1024.png",
    ]);
    expect(metadata.shortcuts?.map((shortcut) => shortcut.url)).toEqual([
      "/events",
      "/jobs",
      "/open-cohort",
    ]);
    expect(metadata.description).not.toMatch(/record|MCP/i);
  });

  it("limits the agent guide to current public entry points", async () => {
    const response = getAgentsGuide();
    const body = await response.text();

    expect(body).toContain("https://buffaloprojects.com/events");
    expect(body).toContain("https://buffaloprojects.com/jobs");
    expect(body).not.toContain("https://buffaloprojects.com/jobs/hiring-beta");
    expect(body).toContain("https://buffaloprojects.com/open-cohort");
    expect(body).toContain(
      "https://buffaloprojects.com/reports/buffalo-jobs-august-2026",
    );
    expect(body).toContain("No cohort is active");
    expect(body).toContain("free and in person at 469 Franklin Makerspace");
    expect(body).not.toMatch(/12 people|twice monthly|5–8 PM/i);
    expect(body).not.toMatch(/buffalo-projects-mcp|46 tools|weekly room/i);
  });
});
