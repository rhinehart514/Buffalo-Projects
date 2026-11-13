import { afterAll, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
});

afterAll(() => vi.unstubAllEnvs());

import {
  createBriefsDependencies,
  handleBriefs,
  type BriefsDependencies,
  type BriefsSources,
} from "./handler";
import { GET } from "./route";

import type { ShownSkill } from "@/projects/skills";

function dependencies(
  overrides: Partial<BriefsDependencies> = {},
): BriefsDependencies {
  return {
    enforceRateLimit: async () => ({ allowed: true }),
    authenticate: async () => ({ uid: "builder-1" }),
    readSources: vi.fn(async () => []),
    readBriefs: vi.fn(async () => []),
    readSkills: vi.fn(async () => []),
    reportError: vi.fn(),
    ...overrides,
  };
}
const request = () => new Request("http://localhost/api/builder/briefs");

describe("private project brief recommendations", () => {
  it("preserves ordinary brief recommendations when skills cannot be read", async () => {
    const deps = dependencies({
      readSkills: async () => {
        throw new Error("skills unavailable");
      },
    });
    expect((await handleBriefs(request(), deps)).status).toBe(200);
    expect(deps.reportError).toHaveBeenCalledOnce();
    expect(deps.readBriefs).toHaveBeenCalledOnce();
  });
  it("authenticates before reading work or briefs", async () => {
    const deps = dependencies({ authenticate: async () => null });
    const response = await handleBriefs(request(), deps);
    expect(response.status).toBe(401);
    expect(deps.readSources).not.toHaveBeenCalled();
    expect(deps.readBriefs).not.toHaveBeenCalled();
    expect(deps.readSkills).not.toHaveBeenCalled();
  });
  it("reads only the caller and never caches their recommendations", async () => {
    const deps = dependencies();
    const response = await handleBriefs(request(), deps);
    expect(deps.readSources).toHaveBeenCalledWith("builder-1");
    expect(deps.readSkills).toHaveBeenCalledWith("builder-1");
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

function sources(overrides: Partial<BriefsSources> = {}): BriefsSources {
  return {
    verifyBuilder: vi.fn(async () => ({ uid: "builder-1" })),
    getBuilder: async () => ({ oneLiner: "Builds data tools", tags: ["sql"] }),
    getBuilderProjects: async () => [
      {
        id: "project-1",
        title: "Transit map",
        description: "Bus arrivals",
        currentAsk: "Need a designer",
        primarySkills: ["maps"],
      },
    ],
    readBriefs: async () => [],
    readOwnSkills: async () => ({ shown: [] }),
    logError: vi.fn(),
    ...overrides,
  };
}

describe("live brief dependencies", () => {
  it("rejects the deployed route before reading anything when unauthenticated", async () => {
    const response = await GET(request());
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("requires an existing Builder account", async () => {
    const io = sources();
    const deps = createBriefsDependencies(io);
    const incoming = request();
    expect(await deps.authenticate(incoming)).toEqual({ uid: "builder-1" });
    expect(io.verifyBuilder).toHaveBeenCalledWith(incoming, {
      requireBuilder: true,
    });
  });

  it("matches on the caller's own Projects and introduction", async () => {
    const deps = createBriefsDependencies(sources());
    expect(await deps.readSources("builder-1")).toEqual([
      {
        projectId: "project-1",
        title: "Transit map",
        repo: null,
        text: ["Transit map", "Bus arrivals", "Need a designer", "maps"],
      },
      {
        projectId: null,
        title: "Your introduction",
        text: ["Builds data tools", "sql"],
      },
    ]);
  });

  it("omits the introduction when the Builder record is missing", async () => {
    const deps = createBriefsDependencies(
      sources({
        getBuilder: async () => null,
        getBuilderProjects: async () => [{ id: "p", title: "Solo" }],
      }),
    );
    expect(await deps.readSources("builder-1")).toEqual([
      {
        projectId: "p",
        title: "Solo",
        repo: null,
        text: ["Solo", undefined, undefined],
      },
    ]);
  });

  it("reads only Shown skills and logs failures with context", async () => {
    const shown: ShownSkill[] = [];
    const io = sources({ readOwnSkills: async () => ({ shown }) });
    const deps = createBriefsDependencies(io);
    expect(await deps.readSkills("builder-1")).toBe(shown);
    const cause = new Error("down");
    deps.reportError(cause);
    expect(io.logError).toHaveBeenCalledWith(
      "Could not read project briefs",
      cause,
    );
  });
});
