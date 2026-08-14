import { describe, expect, it } from "vitest";

import { GET as getAgentsGuide } from "../agents.md/route";
import manifest from "../manifest";
import sitemap from "../sitemap";

describe("public discovery metadata", () => {
  it("indexes the public utilities without manufacturing modification dates", () => {
    const entries = sitemap();

    expect(entries.some((entry) => entry.url.endsWith("/events"))).toBe(true);
    expect(entries.some((entry) => entry.url.endsWith("/jobs"))).toBe(true);
    expect(entries.every((entry) => entry.lastModified === undefined)).toBe(
      true,
    );
    expect(entries.some((entry) => entry.url.includes("/b/"))).toBe(false);
  });

  it("uses the public homepage and current discovery shortcuts", () => {
    const metadata = manifest();

    expect(metadata.start_url).toBe("/");
    expect(metadata.shortcuts?.map((shortcut) => shortcut.url)).toEqual([
      "/events",
      "/jobs",
      "/#interest",
    ]);
    expect(metadata.description).not.toMatch(/record|MCP/i);
  });

  it("limits the agent guide to current public entry points", async () => {
    const response = getAgentsGuide();
    const body = await response.text();

    expect(body).toContain("https://buffaloprojects.com/events");
    expect(body).toContain("https://buffaloprojects.com/jobs");
    expect(body).toContain("https://buffaloprojects.com/#interest");
    expect(body).not.toMatch(/buffalo-projects-mcp|4.?6|weekly room/i);
  });
});
