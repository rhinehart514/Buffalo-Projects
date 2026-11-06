import { publishedJob } from "../facts";
import { normalizeJobPosting } from "../normalize";
import { buildCoverage } from "../refresh";
import type { PublishedJob, PublishedJobsSnapshot } from "../schema";
import { JOBS_SNAPSHOT_SCHEMA_VERSION } from "../schema";

export const PUBLIC_JOBS_READ_AT = new Date("2026-10-26T12:00:00.000Z");

export function publicJobFixture(
  overrides: Partial<PublishedJob> = {},
): PublishedJob {
  return {
    ...publishedJob(
      normalizeJobPosting({
        source: {
          sourceId: "fixture-employer",
          organization: "Fixture Employer",
          sourceUrl: "https://employer.example/careers",
          sourceTier: "canonical-employer",
          sector: "manufacturing",
          verifiedAt: PUBLIC_JOBS_READ_AT.toISOString(),
        },
        externalId: "opening-1",
        title: "Production Technician",
        employer: "Fixture Employer",
        applicationUrl: "https://employer.example/jobs/opening-1",
        location: "Buffalo, NY",
        sector: "manufacturing",
        opportunityKind: "job",
        freshness: "current",
      }),
      PUBLIC_JOBS_READ_AT.toISOString(),
      "checked-at-source",
    ),
    ...overrides,
  };
}

export function publicSnapshotFixture(
  jobs: PublishedJob[],
): PublishedJobsSnapshot {
  const sourceRuns = [...new Set(jobs.map((job) => job.sourceId))].map(
    (sourceId) => ({
      sourceId,
      organization: "Fixture Employer",
      collector: "fixture",
      status: "healthy" as const,
      attemptedAt: PUBLIC_JOBS_READ_AT.toISOString(),
      lastSuccessfulAt: PUBLIC_JOBS_READ_AT.toISOString(),
      observed: jobs.filter((job) => job.sourceId === sourceId).length,
      published: jobs.filter((job) => job.sourceId === sourceId).length,
      previous: 0,
      reason: null,
    }),
  );
  return {
    schemaVersion: JOBS_SNAPSHOT_SCHEMA_VERSION,
    generatedAt: PUBLIC_JOBS_READ_AT.toISOString(),
    jobs,
    sourceRuns,
    coverage: buildCoverage(jobs, sourceRuns),
  };
}
