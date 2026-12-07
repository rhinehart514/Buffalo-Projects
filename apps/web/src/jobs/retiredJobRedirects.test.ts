import { readdirSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { parseJobSlug } from "./jobSlugs";
import { jobSlug } from "./publicPresentation";
import { PUBLISHED_JOBS_SNAPSHOT } from "./publishedSnapshot";
import {
  buildRetiredJobRedirectTable,
  JOB_ROUTE_SEGMENTS,
  retiredJobDestination,
  retiredJobRedirectUrl,
  type RetiredPosting,
} from "./retiredJobRedirects";
import { retiredJobRedirectTable } from "./retiredJobRedirectTable";

const LIVE = "acme-nursing-registered-nurse-icu-1a2b3c";

function posting(overrides: Partial<RetiredPosting>): RetiredPosting {
  return {
    employer: "Acme Nursing",
    title: "Registered Nurse",
    sector: "healthcare",
    occupation: null,
    lastListedAt: "2026-10-01T12:00:00.000Z",
    ...overrides,
  };
}

const TABLE = buildRetiredJobRedirectTable({
  snapshotGeneratedAt: "2026-10-19T12:00:00.000Z",
  liveSlugs: [LIVE],
  postings: [
    posting({
      title: "Registered Nurse - 6 West",
      occupation: { code: "29-1141.00" },
    }),
    posting({ title: "Office Manager", occupation: { code: "11-3012.00" } }),
    posting({
      employer: "Gone Co",
      title: "Nurse",
      occupation: { code: "29-1141.00" },
    }),
    posting({ employer: "Gone Co", title: "Welder", sector: "manufacturing" }),
    posting({ employer: "Gone Co", title: "Painter", sector: "nonexistent" }),
    // Two postings share a readable slug: the later one decides.
    posting({
      employer: "Gone Co",
      title: "Driver",
      sector: "nonexistent",
      lastListedAt: "2026-09-01T12:00:00.000Z",
    }),
    posting({
      employer: "Gone Co",
      title: "Driver",
      sector: "manufacturing",
      lastListedAt: "2026-10-01T12:00:00.000Z",
    }),
  ],
  rolePaths: new Map([["29-1141.00", "/jobs/role/registered-nurses"]]),
  employerSlugs: ["acme", "acme-nursing"],
  sectorSlugs: ["healthcare", "manufacturing"],
});

describe("retired job redirects", () => {
  it("serves live postings and static jobs routes as they are", () => {
    expect(retiredJobDestination(LIVE, TABLE)).toBeNull();
    for (const segment of JOB_ROUTE_SEGMENTS) {
      expect(retiredJobDestination(segment, TABLE)).toBeNull();
    }
    expect(retiredJobDestination("not_a_slug", TABLE)).toBeNull();
  });

  it("follows a retitled posting by its source identity", () => {
    expect(
      retiredJobDestination("acme-nursing-charge-nurse-icu-1a2b3c", TABLE),
    ).toBe(`/jobs/${LIVE}`);
  });

  it("sends a closed posting to its employer, else role, else field", () => {
    // Its employer still has openings, so it goes there before its role.
    expect(
      retiredJobDestination(
        "acme-nursing-registered-nurse-6-west-8bxjmz",
        TABLE,
      ),
    ).toBe("/jobs/employer/acme-nursing");
    expect(
      retiredJobDestination("acme-nursing-office-manager-zz9", TABLE),
    ).toBe("/jobs/employer/acme-nursing");
    // Its employer has no page left, so its role page is next.
    expect(retiredJobDestination("gone-co-nurse-abc", TABLE)).toBe(
      "/jobs/role/registered-nurses",
    );
    expect(retiredJobDestination("gone-co-welder-abc", TABLE)).toBe(
      "/jobs/sector/manufacturing",
    );
    expect(retiredJobDestination("gone-co-painter-abc", TABLE)).toBe("/jobs");
    expect(retiredJobDestination("gone-co-driver-abc", TABLE)).toBe(
      "/jobs/sector/manufacturing",
    );
  });

  it("matches the longest employer for postings the history never saw", () => {
    expect(retiredJobDestination("acme-nursing-night-aide-q1w2e3", TABLE)).toBe(
      "/jobs/employer/acme-nursing",
    );
    expect(retiredJobDestination("acme-welder-q1w2e3", TABLE)).toBe(
      "/jobs/employer/acme",
    );
    expect(
      retiredJobDestination("someone-else-welder-q1w2e3", TABLE),
    ).toBeNull();
  });

  it("drops campaign tags and keeps other query parameters", () => {
    const url = retiredJobRedirectUrl(
      new URL(
        "https://buffaloprojects.com/jobs/gone-co-welder-abc?utm_source=google_jobs_apply&utm_campaign=google_jobs_apply&ref=slack",
      ),
      TABLE,
    );
    expect(url?.toString()).toBe(
      "https://buffaloprojects.com/jobs/sector/manufacturing?ref=slack",
    );
    expect(
      retiredJobRedirectUrl(
        new URL("https://buffaloprojects.com/jobs/employer/gone-co-welder-abc"),
        TABLE,
      ),
    ).toBeNull();
    expect(
      retiredJobRedirectUrl(
        new URL(`https://buffaloprojects.com/jobs/${LIVE}?utm_source=x`),
        TABLE,
      ),
    ).toBeNull();
  });

  it("names every static jobs route, so none is ever redirected", () => {
    const routeDirectories = ["app/(utilities)/jobs", "app/(map)/jobs"].flatMap(
      (directory) =>
        readdirSync(resolve(process.cwd(), directory), { withFileTypes: true })
          .filter(
            (entry) =>
              entry.isDirectory() &&
              !entry.name.startsWith("_") &&
              !entry.name.startsWith("["),
          )
          .map((entry) => entry.name),
    );
    expect(
      routeDirectories.filter((name) => !JOB_ROUTE_SEGMENTS.has(name)),
    ).toEqual([]);
  });
});

describe("the committed redirect table", () => {
  const table = retiredJobRedirectTable();

  it("was built from the committed jobs snapshot", () => {
    // If this fails, run `pnpm --filter @buffalo/web jobs:redirects`.
    expect(table.snapshotGeneratedAt).toBe(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
    const snapshotSlugs = new Set(PUBLISHED_JOBS_SNAPSHOT.jobs.map(jobSlug));
    expect(table.live.filter((slug) => !snapshotSlugs.has(slug))).toEqual([]);
    expect(table.live.length).toBeGreaterThan(0);
  });

  it("serves every live posting and redirects only to non-job pages", () => {
    expect(
      table.live.filter((slug) => retiredJobDestination(slug, table) !== null),
    ).toEqual([]);
    expect(table.live.every((slug) => parseJobSlug(slug) !== null)).toBe(true);
    expect(
      table.targets.every(
        (target) =>
          target === "/jobs" ||
          /^\/jobs\/(?:role|employer|sector)\/[a-z0-9-]+$/u.test(target),
      ),
    ).toBe(true);
  });
});
