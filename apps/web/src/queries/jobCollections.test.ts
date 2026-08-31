import { describe, expect, it } from "vitest";

import { getBuffaloNowProjection } from "./buffaloNow";
import {
  getJobCollectionProjection,
  listJobCollectionSlugs,
} from "./jobCollections";

describe("public Job collection projections", () => {
  it("derives a source-backed employer collection from Buffalo Now", () => {
    const now = getBuffaloNowProjection(
      "2026-08-24",
      "2026-08-24T18:00:00.000Z",
    );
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
    const now = getBuffaloNowProjection(
      "2026-08-24",
      "2026-08-24T18:00:00.000Z",
    );

    expect(listJobCollectionSlugs("employer", now).length).toBeGreaterThan(0);
    expect(listJobCollectionSlugs("location", now)).toContain("buffalo");
    expect(listJobCollectionSlugs("sector", now)).toContain("manufacturing");
  });

  it("keeps raw street and postal details outside grouped Explore records", () => {
    const now = getBuffaloNowProjection(
      "2026-08-24",
      "2026-08-24T18:00:00.000Z",
    );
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
});
