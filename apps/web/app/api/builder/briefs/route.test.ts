import { describe, expect, it, vi } from "vitest";

import { handleBriefs, type BriefsDependencies } from "./handler";

function dependencies(
  overrides: Partial<BriefsDependencies> = {},
): BriefsDependencies {
  return {
    enforceRateLimit: async () => ({ allowed: true }),
    authenticate: async () => ({ uid: "builder-1" }),
    readSources: vi.fn(async () => []),
    readBriefs: vi.fn(async () => []),
    reportError: vi.fn(),
    ...overrides,
  };
}
const request = () => new Request("http://localhost/api/builder/briefs");

describe("private project brief recommendations", () => {
  it("authenticates before reading work or briefs", async () => {
    const deps = dependencies({ authenticate: async () => null });
    const response = await handleBriefs(request(), deps);
    expect(response.status).toBe(401);
    expect(deps.readSources).not.toHaveBeenCalled();
    expect(deps.readBriefs).not.toHaveBeenCalled();
  });
  it("reads only the caller and never caches their recommendations", async () => {
    const deps = dependencies();
    const response = await handleBriefs(request(), deps);
    expect(deps.readSources).toHaveBeenCalledWith("builder-1");
    expect(await response.json()).toEqual({ matches: [] });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
  it("reports a failed public read rather than pretending there are no briefs", async () => {
    const deps = dependencies({
      readBriefs: async () => {
        throw new Error("store unavailable");
      },
    });
    expect((await handleBriefs(request(), deps)).status).toBe(503);
    expect(deps.reportError).toHaveBeenCalledOnce();
  });
  it("stops at the rate limit", async () => {
    const response = new Response(null, { status: 429 });
    const deps = dependencies({
      enforceRateLimit: async () => ({ allowed: false, response }),
    });
    expect(await handleBriefs(request(), deps)).toBe(response);
    expect(deps.readSources).not.toHaveBeenCalled();
  });
});
