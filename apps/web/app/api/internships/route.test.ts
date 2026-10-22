import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

import { GET } from "./route";

interface Item {
  track: string;
  basis: string;
  evidence: string;
  area: string | null;
  job: { title: string; sector: string; applicationUrl: string };
}

// Read the committed snapshot as of its own publication, so source evidence
// is current whatever day the suite runs.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt));
});
afterAll(() => {
  vi.useRealTimers();
});

function get(query = "") {
  return GET(
    new Request(`https://buffaloprojects.com/api/internships${query}`),
  );
}

describe("GET /api/internships", () => {
  it("lists only student openings, each with the words that make it one", async () => {
    const response = get("?limit=50");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(response.headers.get("Cache-Control")).toContain("public");
    expect(body.pagination.totalMatching).toBe(
      body.coverage.internshipCount + body.coverage.earlyCareerCount,
    );
    for (const item of body.opportunities as Item[]) {
      expect(["internship", "early-career"]).toContain(item.track);
      expect(["posting", "classified"]).toContain(item.basis);
      expect(item.evidence.length).toBeGreaterThan(0);
      expect(item.job.applicationUrl).toMatch(/^https?:\/\//u);
    }
  });

  it("filters by track and sector", async () => {
    const internships = await get("?track=internship&limit=50").json();
    expect(internships.pagination.totalMatching).toBe(
      internships.coverage.internshipCount,
    );
    for (const item of internships.opportunities as Item[]) {
      expect(item.track).toBe("internship");
    }
    const tech = await get("?sector=technology&limit=50").json();
    for (const item of tech.opportunities as Item[]) {
      expect(item.job.sector).toBe("technology");
    }
  });

  it("filters by study area", async () => {
    const response = get("?area=software-data&limit=50");
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.opportunities.length).toBeGreaterThan(0);
    expect(
      body.opportunities.every((item: Item) => item.area === "software-data"),
    ).toBe(true);
    expect(get("?area=astronomy").status).toBe(400);
  });

  it("pages with a cursor and never repeats an opening", async () => {
    const all = await get("?limit=50").json();
    const first = await get("?limit=2").json();
    expect(first.opportunities.length).toBe(
      Math.min(2, all.pagination.totalMatching),
    );
    if (!first.pagination.hasMore) {
      return;
    }
    const second = await get(
      `?limit=2&cursor=${first.pagination.nextCursor}`,
    ).json();
    expect(second.pagination.cursor).toBe("provided");
    const firstKeys = new Set(
      (first.opportunities as Item[]).map(
        (item) => `${item.job.title}|${item.job.applicationUrl}`,
      ),
    );
    for (const item of second.opportunities as Item[]) {
      expect(
        firstKeys.has(`${item.job.title}|${item.job.applicationUrl}`),
      ).toBe(false);
    }
  });

  it("rejects unknown values without caching the error", () => {
    const bad = get("?track=apprenticeship");
    expect(bad.status).toBe(400);
    expect(bad.headers.get("Cache-Control")).toBe("no-store");
    expect(get("?cursor=nope").status).toBe(400);
    expect(get("?limit=0").status).toBe(400);
    expect(get("?workMode=moon").status).toBe(400);
  });
});
