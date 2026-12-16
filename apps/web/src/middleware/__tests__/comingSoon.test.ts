import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { proxy } from "../../../proxy";

import { COMING_SOON, showsComingSoon } from "@/lib/comingSoon";

const request = (path: string, method = "GET") =>
  new NextRequest(new URL(path, "https://buffaloprojects.com"), { method });

describe("every page while the next version is built", () => {
  it("covers page reads and leaves agents, apps and files alone", () => {
    for (const page of [
      "/",
      "/jobs",
      "/jobs/full-time",
      "/events",
      "/map",
      "/projects",
      "/funding",
    ]) {
      expect(showsComingSoon("GET", page, true), page).toBe(true);
    }
    for (const open of [
      "/api/jobs",
      "/api/events/mcp",
      "/mcp",
      "/network-mcp",
      "/oauth/authorize",
      "/cli/login",
      "/.well-known/oauth-protected-resource",
      "/embed/jobs",
      "/robots.txt",
      "/sitemap.xml",
      "/llms.txt",
      "/agents.md",
      "/coming-soon",
    ]) {
      expect(showsComingSoon("GET", open, true), open).toBe(false);
    }
    expect(showsComingSoon("POST", "/jobs", true)).toBe(false);
    expect(showsComingSoon("GET", "/jobs", false)).toBe(false);
  });

  it.runIf(COMING_SOON)(
    "answers a page with the screen and a 503 crawlers wait on",
    () => {
      const response = proxy(request("/jobs"));
      expect(response.status).toBe(503);
      expect(response.headers.get("x-middleware-rewrite")).toBe(
        "https://buffaloprojects.com/coming-soon",
      );
      expect(response.headers.get("retry-after")).toBe("86400");
      expect(response.headers.get("x-coming-soon")).toBe("1");
      expect(response.headers.get("x-frame-options")).toBe("DENY");
    },
  );

  it.runIf(COMING_SOON)("keeps the API and MCP answering", () => {
    expect(proxy(request("/api/jobs")).status).not.toBe(503);
    expect(proxy(request("/mcp", "POST")).status).not.toBe(503);
  });
});
