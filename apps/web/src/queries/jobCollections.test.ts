import { describe, expect, it } from "vitest";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

import { getBuffaloNowProjection } from "./buffaloNow";
import {
  getJobCollectionProjection,
  listJobCollectionSlugs,
} from "./jobCollections";

const SNAPSHOT_READ_AT = new Date(
  new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt).getTime() + 60 * 60 * 1_000,
);
const SNAPSHOT_READ_DATE = SNAPSHOT_READ_AT.toISOString().slice(0, 10);
const SNAPSHOT_READ_ISO = SNAPSHOT_READ_AT.toISOString();

describe("public Job collection projections", () => {
  it("derives a source-backed employer collection from Buffalo Now", () => {
    const now = getBuffaloNowProjection(SNAPSHOT_READ_DATE, SNAPSHOT_READ_ISO);
    const employer = now.data.jobs
      .find((job) => job.employerPath)
      ?.employerPath.split("/")
      .at(-1);
    expect(employer).toBeTruthy();
    if (!employer) {
      throw new Error("Expected a current employer collection");
    }

    const projection = getJobCollectionProjection("employer", employer, now);

    expect(projection).toMatchObject({
      kind: "buffalo-now",
      scope: { kind: "public" },
      data: {
        collection: { kind: "employer", slug: employer },
      },
    });
    expect(projection?.data.jobs.length).toBeGreaterThan(0);
    expect(projection?.evidence.length).toBeGreaterThan(0);
    expect(
      projection?.data.jobs.every((job) =>
        projection.evidence.some(
          (evidence) => evidence.sourceId === job.sourceId,
        ),
      ),
    ).toBe(true);
  });

  it("publishes canonical route slugs for every collection family", () => {
    const now = getBuffaloNowProjection(SNAPSHOT_READ_DATE, SNAPSHOT_READ_ISO);

    expect(listJobCollectionSlugs("employer", now).length).toBeGreaterThan(0);
    expect(listJobCollectionSlugs("location", now)).toContain("buffalo");
    expect(listJobCollectionSlugs("sector", now)).toContain("manufacturing");
  });

  it("keeps raw street and postal details outside grouped Explore records", () => {
    const now = getBuffaloNowProjection(SNAPSHOT_READ_DATE, SNAPSHOT_READ_ISO);
    const buffalo = getJobCollectionProjection("location", "buffalo", now);
    expect(buffalo).not.toBeNull();
    expect(
      buffalo?.data.jobs.every(
        (job) =>
          job.location.includes("Buffalo") &&
          !/\b\d{5}(?:-\d{4})?\b/.test(job.location),
      ),
    ).toBe(true);
  });

  it("counts each source's stated schedule and links a town to other towns", () => {
    const now = getBuffaloNowProjection(SNAPSHOT_READ_DATE, SNAPSHOT_READ_ISO);
    const buffalo = getJobCollectionProjection("location", "buffalo", now);
    if (!buffalo) {
      throw new Error("Expected a Buffalo location collection");
    }
    const { jobs, facts, relatedGroups } = buffalo.data;

    expect(facts.fullTime).toBe(
      jobs.filter((job) => job.employmentType === "full_time").length,
    );
    expect(facts.partTime).toBe(
      jobs.filter((job) => job.employmentType === "part_time").length,
    );
    const towns = relatedGroups.find(
      (group) => group.title === "Other towns hiring",
    );
    expect(towns?.links.length).toBeGreaterThan(0);
    expect(
      towns?.links.every(
        (link) =>
          link.href.startsWith("/jobs/location/") &&
          link.href !== "/jobs/location/buffalo" &&
          link.count >= 3,
      ),
    ).toBe(true);
  });

  it("links town and field pages to indexable role pages", () => {
    const now = getBuffaloNowProjection(SNAPSHOT_READ_DATE, SNAPSHOT_READ_ISO);
    const roleCounts = new Map(
      listJobCollectionSlugs("role", now).map((slug) => [
        `/jobs/role/${slug}`,
        getJobCollectionProjection("role", slug, now)!.data.jobs.length,
      ]),
    );
    for (const [kind, slug] of [
      ["location", "buffalo"],
      ["sector", "healthcare"],
    ] as const) {
      const roles = getJobCollectionProjection(
        kind,
        slug,
        now,
      )?.data.relatedGroups.find((group) => group.title === "Roles");
      expect(roles?.links.length).toBeGreaterThan(0);
      expect(
        roles?.links.every(
          (link) => (roleCounts.get(link.href) ?? 0) >= 5 && link.count > 0,
        ),
      ).toBe(true);
    }
  });
});
