// @vitest-environment node

import { describe, expect, it } from "vitest";

import { GET as getWellKnownMcp } from "../.well-known/mcp.json/route";
import { GET as getServerCard } from "../.well-known/mcp/server-card.json/route";
import { eventsMcpRouteOptions } from "../api/events/mcp/options";
import { JOBS_MCP_TOOLS } from "../api/jobs/mcp/options";

import { publicMcpServerCard } from "./serverCard";

describe("MCP server card", () => {
  it("serves identical JSON with open CORS at both well-known paths", async () => {
    const [a, b] = [getServerCard(), getWellKnownMcp()];
    expect(a.status).toBe(200);
    expect(a.headers.get("access-control-allow-origin")).toBe("*");
    expect(b.headers.get("access-control-allow-origin")).toBe("*");
    expect(a.headers.get("content-type")).toContain("application/json");
    expect(await a.json()).toEqual(await b.json());
  });

  it("points at the real endpoints and tools, with no auth or adoption claims", () => {
    const card = publicMcpServerCard();
    expect(card.remotes[0]?.url).toBe("https://buffaloprojects.com/mcp");
    expect(card.authentication.required).toBe(false);
    const [jobs, events] = card.servers;
    expect(jobs?.remotes[0]?.url).toBe(
      "https://buffaloprojects.com/api/jobs/mcp",
    );
    expect(jobs?.tools).toEqual([...JOBS_MCP_TOOLS]);
    expect(events?.remotes[0]?.url).toBe(
      "https://buffaloprojects.com/api/events/mcp",
    );
    expect(events?.tools).toEqual([...eventsMcpRouteOptions.tools]);
    expect(card.privacyPolicyUrl).toBe(
      "https://buffaloprojects.com/legal/privacy",
    );
    expect(JSON.stringify(card)).not.toMatch(/nonprofit|formerly|adopt/iu);
  });
});
