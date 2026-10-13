import { afterAll, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
});

afterAll(() => vi.unstubAllEnvs());

import {
  handleOpportunities,
  type OpportunitiesDependencies,
  type ProjectForMatching,
} from "../handler";
import { GET } from "../route";

import { opportunitiesResponseSchema } from "@/jobs/projectMatchContract";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJob,
} from "@/jobs/publishedSnapshot";
import type { OwnSkillsView } from "@/projects/skills";

const base = PUBLISHED_JOBS_SNAPSHOT.jobs[0]!;
const jobs: PublishedJob[] = [
  { ...base, id: "a", title: "Community Events Host", sector: "arts_culture" },
  { ...base, id: "b", title: "Line Cook", sector: "retail_hospitality_food" },
  {
    ...base,
    id: "c",
    title: "Electronics Assembler",
    facts: {
      ...base.facts,
      skills: [
        {
          value: "soldering",
          requirement: "required",
          quote: "experience soldering through-hole components",
        },
        {
          value: "drivers license",
          requirement: "required",
          quote: "Valid driver's license",
        },
      ],
    },
  },
];
const skills: OwnSkillsView = {
  suggested: [],
  shown: [
    {
      skill: "soldering",
      label: "Soldering",
      strength: "shown",
      confirmedAt: "2026-10-07T00:00:00Z",
      audiences: [],
      evidence: [
        {
          skill: "soldering",
          entryId: "e1",
          projectId: "door-list",
          field: "title",
          line: "Soldered the door counter board",
          start: 0,
          occurredAt: "2026-10-06T00:00:00Z",
          entryVisibility: "private",
          support: "work-line",
        },
      ],
      vouches: [],
    },
  ],
  dismissed: [],
  unsupported: [],
  entriesRead: 1,
  projectsRead: 1,
};
const doorList: ProjectForMatching = {
  id: "door-list",
  title: "Door List",
  description: "Sign-in at the door for community events",
};

function dependencies(
  overrides: Partial<OpportunitiesDependencies> = {},
): OpportunitiesDependencies & { reads: string[]; errors: number } {
  const reads: string[] = [];
  const state = {
    reads,
    errors: 0,
    enforceRateLimit: async () => ({ allowed: true }),
    authenticate: async () => ({ uid: "builder-1" }),
    readIntroduction: async (uid: string) => {
      reads.push(`introduction:${uid}`);
      return { oneLiner: "", tags: [] };
    },
    readProjects: async (uid: string) => {
      reads.push(`projects:${uid}`);
      return [doorList];
    },
    readJobs: () => jobs,
    readSkills: async (uid: string) => {
      reads.push(`skills:${uid}`);
      return skills;
    },
    reportError: () => {
      state.errors += 1;
    },
    ...overrides,
  };
  return state;
}

const request = () => new Request("http://localhost/api/builder/opportunities");

describe("GET /api/builder/opportunities", () => {
  it("protects the deployed route before reading private work", async () => {
    const response = await GET(request());
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("requires a signed-in builder", async () => {
    const deps = dependencies({ authenticate: async () => null });
    const response = await handleOpportunities(request(), deps);
    expect(response.status).toBe(401);
    expect(deps.reads).toEqual([]);
  });

  it("reads only the caller's own work and is never cached", async () => {
    const deps = dependencies();
    const response = await handleOpportunities(request(), deps);
    const body = opportunitiesResponseSchema.parse(await response.json());

    expect(deps.reads.sort()).toEqual([
      "introduction:builder-1",
      "projects:builder-1",
      "skills:builder-1",
    ]);
    expect(body.openings).toBe(3);
    expect(body.matches.map((match) => match.jobTitle)).toEqual([
      "Community Events Host",
    ]);
    expect(body.matches[0]?.projectId).toBe("door-list");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("matches Shown skills with both quotes and flags the required credential", async () => {
    const response = await handleOpportunities(request(), dependencies());
    const body = opportunitiesResponseSchema.parse(await response.json());
    expect(body.shownSkills).toBe(1);
    expect(body.skillMatches).toHaveLength(1);
    expect(body.skillMatches[0]).toMatchObject({
      jobTitle: "Electronics Assembler",
      skills: [
        {
          postingQuote: "experience soldering through-hole components",
          work: { line: "Soldered the door counter board" },
        },
      ],
      credentials: [{ skill: "drivers license", requirement: "required" }],
    });
  });

  it("returns the rate limit response untouched", async () => {
    const limited = new Response(null, { status: 429 });
    const deps = dependencies({
      enforceRateLimit: async () => ({ allowed: false, response: limited }),
    });
    expect(await handleOpportunities(request(), deps)).toBe(limited);
  });

  it("fails closed with a server error", async () => {
    const deps = dependencies({
      readIntroduction: async () => {
        throw new Error("down");
      },
    });
    const response = await handleOpportunities(request(), deps);
    expect(response.status).toBe(500);
    expect(deps.errors).toBe(1);
  });
});

it("falls back to word matches when skills fail", async () => {
  const deps = dependencies({
    readSkills: async () => {
      throw new Error("skills down");
    },
  });
  const response = await handleOpportunities(request(), deps);
  expect(response.status).toBe(200);
  const body = opportunitiesResponseSchema.parse(await response.json());
  expect(body.matches.map((match) => match.jobTitle)).toEqual([
    "Community Events Host",
  ]);
  expect(body.skillMatches).toEqual([]);
  expect(body.shownSkills).toBe(0);
  expect(deps.errors).toBe(1);
});

it("returns the own view from the same skill read when requested by the profile", async () => {
  const deps = dependencies();
  const response = await handleOpportunities(
    new Request("http://localhost/api/builder/opportunities?includeSkills=1"),
    deps,
  );
  const body = opportunitiesResponseSchema.parse(await response.json());
  expect(body.skills).toEqual(skills);
  expect(deps.reads.filter((read) => read.startsWith("skills:"))).toHaveLength(
    1,
  );
});
