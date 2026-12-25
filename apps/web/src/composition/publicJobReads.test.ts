import "@/test/pinJobsSnapshotClock";

import { expect, it } from "vitest";

import { readPublicJobPublication } from "./publicJobReads";

import { readJobCollections } from "@/jobs/publicIndex";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { BUNDLED_JOBS, bundledProjection } from "@/test/publishedReads";

it("publishes counts from the dated public projection and source-backed collection inventories", () => {
  const publication = readPublicJobPublication(BUNDLED_JOBS);
  const jobs = bundledProjection(
    publication.generatedAt.slice(0, 10),
    publication.generatedAt,
  ).data.jobs;
  const { employers, sectors } = readJobCollections(new Date(), BUNDLED_JOBS);
  expect(publication.generatedAt).toBe(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
  expect(publication.openingCount).toBe(jobs.length);
  expect(publication.sourceCount).toBe(
    new Set(jobs.map((job) => job.sourceId)).size,
  );
  expect(publication.payCount).toBe(jobs.filter((job) => job.pay).length);
  expect(publication.knownWorkMode).toBe(
    jobs.filter((job) => job.workMode && job.workMode !== "unknown").length,
  );
  expect(publication.knownEmploymentType).toBe(
    jobs.filter((job) => job.employmentType && job.employmentType !== "unknown")
      .length,
  );
  expect(publication.employerCollections).toEqual(
    employers.map(({ slug, label, jobs: openings }) => ({
      slug,
      label,
      count: openings.length,
    })),
  );
  expect(publication.sectorCollections).toHaveLength(sectors.length);
  expect(Object.isFrozen(publication)).toBe(true);
});
