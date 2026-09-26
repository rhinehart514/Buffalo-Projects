import { describe, expect, it } from "vitest";

import { publishedJob } from "../facts";
import { normalizeJobPosting } from "../normalize";
import type { PublishedJob, PublishedJobsSnapshot } from "../publishedSnapshot";
import {
  applyCollectedPartition,
  assembleSourceRuns,
  buildCoverage,
  dedupePublishedJobs,
  pruneExpiredUnattemptedJobs,
  validatePublishedSnapshot,
  canonicalListingKey,
} from "../refresh";

const NOW = new Date("2026-08-10T12:00:00.000Z");

function job(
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
      verifiedAt: "2026-08-10",
    },
    sourceId: "test-source",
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

describe("jobs snapshot publication", () => {
  it("keeps posting ids in URLs while removing tracking parameters", () => {
    expect(
      canonicalListingKey(
        "https://example.com/careers?job=123&utm_source=mail",
      ),
    ).toBe("example.com/careers?job=123");
    expect(canonicalListingKey("https://example.com/careers?job=456")).not.toBe(
      canonicalListingKey("https://example.com/careers?job=123"),
    );
  });
  it("replaces a source after a complete, publishable scan", () => {
    const result = applyCollectedPartition(
      [job("old")],
      {
        sourceId: "test-source",
        organization: "Test Employer",
        collector: "workday-cxs",
        attemptedAt: NOW.toISOString(),
        status: "complete",
        jobs: [job("new")],
        observed: 1,
        reason: null,
      },
      NOW,
    );

    expect(result.jobs.map((entry) => entry.externalId)).toEqual(["new"]);
    expect(result.run).toMatchObject({
      status: "healthy",
      previous: 1,
      published: 1,
    });
  });

  it("retains recent healthy inventory after partial or empty scans", () => {
    const result = applyCollectedPartition(
      [job("keep")],
      {
        sourceId: "test-source",
        organization: "Test Employer",
        collector: "jsonld",
        attemptedAt: NOW.toISOString(),
        status: "partial",
        jobs: [],
        observed: 0,
        reason: "pagination stopped early",
      },
      NOW,
    );

    expect(result.jobs).toHaveLength(1);
    expect(result.jobs[0]?.evidenceBasis).toBe("retained-after-failure");
    expect(result.run).toMatchObject({
      status: "retained",
      reason: "pagination stopped early",
    });
  });

  it("does not retain source data beyond the bounded failure window", () => {
    const result = applyCollectedPartition(
      [job("stale", { checkedAt: "2026-07-01T12:00:00.000Z" })],
      {
        sourceId: "test-source",
        organization: "Test Employer",
        collector: "workday-cxs",
        attemptedAt: NOW.toISOString(),
        status: "failed",
        jobs: [],
        observed: 0,
        reason: "timeout",
      },
      NOW,
    );

    expect(result.jobs).toEqual([]);
    expect(result.run.status).toBe("failed");
  });

  it("removes old manual inventory unless its source was checked", () => {
    const stale = job("stale", {
      checkedAt: "2026-07-01T12:00:00.000Z",
    });

    expect(pruneExpiredUnattemptedJobs([stale], new Set(), NOW)).toEqual([]);
    expect(
      pruneExpiredUnattemptedJobs([stale], new Set(["test-source"]), NOW),
    ).toEqual([stale]);
  });

  it("merges tracking variants and keeps the employer record over the 43North copy", () => {
    const direct = job("same", {
      applicationUrl: "https://example.com/jobs/same?source=employer",
    });
    const board = job("board", {
      id: "43north-jobs-43north-org-jobs:board",
      sourceId: "43north-jobs-43north-org-jobs",
      source: {
        ...direct.source,
        sourceId: "43north-jobs-43north-org-jobs",
        organization: "43North",
        sourceTier: "local-board",
      },
      sourceTier: "local-board",
      applicationUrl: "https://example.com/jobs/same?utm_source=43north",
      evidenceBasis: "source-reported",
    });

    const result = dedupePublishedJobs([direct, board]);

    expect(result).toHaveLength(1);
    expect(result[0]?.sourceId).toBe(direct.sourceId);
  });

  it("rejects snapshots whose coverage is not derived from their jobs", () => {
    const jobs = [job("one")];
    const sourceRuns = [
      {
        sourceId: "test-source",
        organization: "Test Employer",
        collector: "test",
        status: "healthy" as const,
        attemptedAt: NOW.toISOString(),
        lastSuccessfulAt: NOW.toISOString(),
        observed: 1,
        published: 1,
        previous: 0,
        reason: null,
      },
    ];
    const snapshot: PublishedJobsSnapshot = {
      schemaVersion: 2,
      generatedAt: NOW.toISOString(),
      jobs,
      coverage: {
        ...buildCoverage(jobs, sourceRuns),
        activePostingCount: 99,
      },
      sourceRuns,
    };

    expect(validatePublishedSnapshot(snapshot)).toContain(
      "coverage does not match jobs and source runs",
    );
    expect(
      validatePublishedSnapshot({
        ...snapshot,
        sourceRuns: sourceRuns.map((run) => ({
          ...run,
          organization: "",
        })),
      }),
    ).toContain("test-source does not identify an organization");
  });

  it("rejects an opening without an explicit hiring organization", () => {
    const jobs = [job("one", { employer: null })];
    const sourceRuns: PublishedJobsSnapshot["sourceRuns"] = [
      {
        sourceId: "test-source",
        organization: "Job Board",
        collector: "test",
        status: "healthy",
        attemptedAt: NOW.toISOString(),
        lastSuccessfulAt: NOW.toISOString(),
        observed: 1,
        published: 1,
        previous: 0,
        reason: null,
      },
    ];
    const snapshot: PublishedJobsSnapshot = {
      schemaVersion: 2,
      generatedAt: NOW.toISOString(),
      jobs,
      coverage: buildCoverage(jobs, sourceRuns),
      sourceRuns,
    };

    expect(validatePublishedSnapshot(snapshot)).toContain(
      "1 job does not identify a hiring organization",
    );
  });

  it("does not publish a collected opening without a hiring organization", () => {
    const result = applyCollectedPartition(
      [],
      {
        sourceId: "test-source",
        organization: "Job Board",
        collector: "test",
        attemptedAt: NOW.toISOString(),
        status: "complete",
        jobs: [job("one", { employer: null })],
        observed: 1,
        reason: null,
      },
      NOW,
    );

    expect(result.jobs).toEqual([]);
    expect(result.run).toMatchObject({
      status: "failed",
      published: 0,
      reason: "complete scan produced no publishable jobs",
    });
  });

  it("reports an attempted source even when it publishes no jobs", () => {
    const failedRun: PublishedJobsSnapshot["sourceRuns"][number] = {
      sourceId: "empty-source",
      organization: "Empty Source",
      collector: "consider",
      status: "failed",
      attemptedAt: NOW.toISOString(),
      lastSuccessfulAt: null,
      observed: 0,
      published: 0,
      previous: 0,
      reason: "source returned an invalid response",
    };

    const sourceRuns = assembleSourceRuns(
      [job("one")],
      [],
      new Map([[failedRun.sourceId, failedRun]]),
    );

    expect(sourceRuns.map((run) => run.sourceId)).toEqual([
      "empty-source",
      "test-source",
    ]);
    expect(sourceRuns[0]).toEqual(failedRun);
    expect(buildCoverage([job("one")], sourceRuns)).toMatchObject({
      sourceCount: 2,
      healthySourceCount: 1,
      failedSourceCount: 1,
    });
  });
});
