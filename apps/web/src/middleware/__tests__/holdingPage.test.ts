import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { proxy } from "../../../proxy";

const at = (path: string) =>
  proxy(new NextRequest(`https://buffaloprojects.com${path}`));

describe("holding page", () => {
  it("answers every page with Day 1 of shipping, as a temporary 503", async () => {
    for (const path of ["/", "/jobs", "/map?q=x", "/projects", "/signin"]) {
      const response = at(path);
      expect(response.status).toBe(503);
      expect(response.headers.get("retry-after")).toBe("3600");
      expect(await response.text()).toContain(
        "Day 1 of shipping is in progress",
      );
    }
  });

  it("keeps the API, MCP, OAuth and data files up for agents and the refresh", () => {
    for (const path of [
      "/api/jobs",
      "/mcp",
      "/oauth/authorize",
      "/.well-known/oauth-authorization-server",
      "/funding/feed.json",
      "/sitemap.xml",
      "/robots.txt",
      "/data/jobs/jobs.csv",
    ]) {
      expect(at(path).status).not.toBe(503);
    }
  });
});
