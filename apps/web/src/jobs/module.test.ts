import { describe, expect, it } from "vitest";

import {
  BUFFALO_MODULE_CONTRACT_VERSION,
  validateBuffaloModuleManifest,
} from "@buffalo/module-contracts";

import { publishedJob } from "./facts";
import { normalizeJobPosting } from "./normalize";
import type { PublishedJob } from "./publishedSnapshot";
import { applyCollectedPartition } from "./refresh";
import { JOBS_MODULE_MANIFEST } from "./module";

const NOW = new Date("2026-08-10T12:00:00.000Z");

function opening(
  externalId: string,
  overrides: Partial<PublishedJob> = {},
): PublishedJob {
  const normalized = normalizeJobPosting({
    source: {
      sourceId: "test-source",
      organization: "Test Employer",
      sourceUrl: "https://example.com/careers",
      sourceTier: "canonical-employer",
      sector: "manufacturing",
      geography: "Buffalo, NY",
      platform: "Test ATS",
      verifiedAt: NOW.toISOString(),
    },
    externalId,
    title: `Technician ${externalId}`,
    employer: "Test Employer",
    url: `https://example.com/jobs/${externalId}`,
    applicationUrl: `https://example.com/jobs/${externalId}?apply=1`,
    location: "Buffalo, NY",
    opportunityKind: "job",
    sector: "manufacturing",
    sourceTier: "canonical-employer",
    freshness: "current",
  });

  return {
    ...publishedJob(normalized, NOW.toISOString(), "checked-at-source"),
    ...overrides,
  };
}

describe("Jobs module adapter", () => {
  it("publishes a valid contract manifest for the current Jobs seams", () => {
    expect(JOBS_MODULE_MANIFEST.contractVersion).toBe(
      BUFFALO_MODULE_CONTRACT_VERSION,
    );
    expect(validateBuffaloModuleManifest(JOBS_MODULE_MANIFEST)).toEqual([]);
    expect(Object.isFrozen(JOBS_MODULE_MANIFEST)).toBe(true);
    expect(JOBS_MODULE_MANIFEST.records.map((record) => record.id)).toEqual([
      "jobs.opening",
    ]);
    expect(JOBS_MODULE_MANIFEST.sources[0]?.supportsRecords).toEqual([
      "jobs.opening",
    ]);
    expect(JOBS_MODULE_MANIFEST.renderers.map(({ id }) => id)).toEqual([
      "jobs.opening-object-renderer",
    ]);
  });

  it("keeps source continuation links outside the Action lifecycle", () => {
    const job = opening("continuation");

    expect(job.applicationUrl).toBe(
      "https://example.com/jobs/continuation?apply=1",
    );
    expect("actions" in JOBS_MODULE_MANIFEST).toBe(false);
    expect("watches" in JOBS_MODULE_MANIFEST).toBe(false);
    expect(JOBS_MODULE_MANIFEST.capabilities.map(({ id }) => id)).toEqual([
      "jobs.find-opening",
    ]);
  });

  it("maps a normalized opening through the existing complete publication gate", () => {
    const result = applyCollectedPartition(
      [opening("old")],
      {
        sourceId: "test-source",
        organization: "Test Employer",
        collector: "workday-cxs",
        attemptedAt: NOW.toISOString(),
        status: "complete",
        jobs: [opening("new")],
        observed: 1,
        reason: null,
      },
      NOW,
    );

    expect(result.jobs.map((job) => job.externalId)).toEqual(["new"]);
    expect(result.run).toMatchObject({
      sourceId: "test-source",
      status: "healthy",
      previous: 1,
      published: 1,
    });
  });

  it("keeps recent inventory after a partial source result", () => {
    const result = applyCollectedPartition(
      [opening("keep")],
      {
        sourceId: "test-source",
        organization: "Test Employer",
        collector: "jsonld",
        attemptedAt: NOW.toISOString(),
        status: "partial",
        jobs: [],
        observed: 0,
        reason: "detail inventory is incomplete",
      },
      NOW,
    );

    expect(result.jobs).toHaveLength(1);
    expect(result.jobs[0]?.evidenceBasis).toBe("retained-after-failure");
    expect(result.run).toMatchObject({
      status: "retained",
      reason: "detail inventory is incomplete",
    });
  });
});
