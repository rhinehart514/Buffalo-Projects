import { describe, expect, it } from "vitest";

import { workspaceManifest } from "../(authenticated)/app/workspaceManifest";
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

  it("uses the public entry and current discovery shortcuts", () => {
    const metadata = manifest();

    expect(metadata.start_url).toBe("/");
    expect(metadata.shortcuts?.map((shortcut) => shortcut.url)).toEqual([
      "/events",
      "/jobs",
      "/design",
    ]);
    expect(metadata.description).not.toMatch(/cohort|record|MCP/i);
  });

  it("limits the agent guide to current public entry points", async () => {
    const response = getAgentsGuide();
    const body = await response.text();

    expect(body).toContain("https://buffaloprojects.com/events");
    expect(body).toContain("https://buffaloprojects.com/jobs");
    expect(body).toContain("https://buffaloprojects.com/design");
    expect(body).not.toContain("https://buffaloprojects.com/#interest");
    expect(body).not.toMatch(/buffalo-projects-mcp|4.?6|weekly room/i);
  });
});

describe("inherited workspace install metadata", () => {
  it("opens the private workspace instead of presenting intake as an app", () => {
    const metadata = workspaceManifest();

    expect(metadata.start_url).toBe("/app");
    expect(metadata.shortcuts?.map((shortcut) => shortcut.url)).toEqual([
      "/app",
    ]);
    expect(metadata.description).not.toMatch(/cohort|interest|events/i);
  });
});
