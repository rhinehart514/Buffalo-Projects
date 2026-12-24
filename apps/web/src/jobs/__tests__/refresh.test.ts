import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { publishedJob } from "../facts";
import { normalizeJobPosting } from "../normalize";
import type { PublishedJob, PublishedJobsSnapshot } from "../publishedSnapshot";
import {
  aggregateDropError,
  applyCollectedPartition,
  assembleSourceRuns,
  buildCoverage,
  dedupePublishedJobs,
  pruneExpiredUnattemptedJobs,
  summarizeRemovals,
  validatePublishedSnapshot,
  MAX_RETAINED_SOURCE_AGE_DAYS,
  SOURCE_DROP_LIMITS,
  suspiciousSourceDrop,
  type CollectedSourcePartition,
} from "../refresh";
import { canonicalListingKey } from "../urlIdentity";
import { FORTY_THREE_NORTH_SOURCE } from "../sourceRegistry";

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
        authoritative: true,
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
        authoritative: false,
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
        authoritative: true,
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
        authoritative: true,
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

describe("dead job removal", () => {
  function partition(
    overrides: Partial<CollectedSourcePartition>,
  ): CollectedSourcePartition {
    return {
      sourceId: "test-source",
      organization: "Test Employer",
      collector: "workday-cxs",
      attemptedAt: NOW.toISOString(),
      status: "complete",
      jobs: [],
      observed: 0,
      reason: null,
      authoritative: true,
      ...overrides,
    };
  }

  it("accepts a complete, empty scan of an employer's own system as no openings", () => {
    const result = applyCollectedPartition(
      [job("a"), job("b")],
      partition({}),
      NOW,
    );

    expect(result.jobs).toEqual([]);
    expect(result.run).toMatchObject({ status: "healthy", published: 0 });
    expect([...result.removals]).toEqual([
      ["test-source:a", "absent-from-authoritative-source"],
      ["test-source:b", "absent-from-authoritative-source"],
    ]);
  });

  it("keeps a republisher's inventory when its scan comes back empty", () => {
    const result = applyCollectedPartition(
      [job("a")],
      partition({ collector: "consider", authoritative: false }),
      NOW,
    );

    expect(result.run.status).toBe("retained");
    expect(result.jobs).toHaveLength(1);
    expect(result.removals.size).toBe(0);
  });

  it("publishes verified Workday details without renewing or closing omitted jobs", () => {
    const yesterday = "2026-08-09T12:00:00.000Z";
    const prior = [
      job("updated", { checkedAt: yesterday }),
      job("recent", { checkedAt: yesterday }),
      job("old", { checkedAt: "2026-07-20T12:00:00.000Z" }),
      job("gone"),
    ];
    const result = applyCollectedPartition(
      prior,
      partition({
        verifiedSitemap: true,
        status: "partial",
        observed: 2,
        jobs: [job("updated", { title: "New title" }), job("new")],
        goneJobIds: ["test-source:gone"],
      }),
      NOW,
    );
    expect(result.run).toMatchObject({ status: "partial", published: 3 });
    expect(result.jobs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          externalId: "updated",
          title: "New title",
          evidenceBasis: "checked-at-source",
        }),
        expect.objectContaining({
          externalId: "new",
          evidenceBasis: "checked-at-source",
        }),
        expect.objectContaining({
          externalId: "recent",
          checkedAt: yesterday,
          evidenceBasis: "retained-after-failure",
        }),
      ]),
    );
    expect(result.removals.get("test-source:old")).toBe("evidence-too-old");
    expect(result.removals.get("test-source:gone")).toBe("detail-gone");
    expect(buildCoverage(result.jobs, [result.run]).healthySourceCount).toBe(0);
    const first = applyCollectedPartition(
      [],
      partition({
        verifiedSitemap: true,
        status: "partial",
        jobs: [job("new")],
        observed: 1,
      }),
      NOW,
    );
    expect(first.jobs).toHaveLength(1);
    expect(buildCoverage(first.jobs, [first.run]).healthySourceCount).toBe(0);
  });

  it("drops a job whose detail page is gone without doubting the rest", () => {
    const partial = applyCollectedPartition(
      [job("gone"), job("kept")],
      partition({
        status: "partial",
        jobs: [job("kept")],
        observed: 1,
        goneJobIds: ["test-source:gone"],
      }),
      NOW,
    );
    expect(partial.jobs.map((entry) => entry.externalId)).toEqual(["kept"]);
    expect(partial.jobs[0]?.evidenceBasis).toBe("retained-after-failure");
    expect([...partial.removals]).toEqual([
      ["test-source:gone", "detail-gone"],
    ]);

    const healthy = applyCollectedPartition(
      [job("gone"), job("kept")],
      partition({
        jobs: [job("kept")],
        observed: 1,
        goneJobIds: ["test-source:gone"],
      }),
      NOW,
    );
    expect(healthy.run.status).toBe("healthy");
    expect([...healthy.removals]).toEqual([
      ["test-source:gone", "detail-gone"],
    ]);
  });

  it("names a passed deadline over absence, and age when nothing can be retained", () => {
    const closed = applyCollectedPartition(
      [job("late", { deadline: "2026-08-01" }), job("kept")],
      partition({ jobs: [job("kept")], observed: 1 }),
      NOW,
    );
    expect([...closed.removals]).toEqual([
      ["test-source:late", "deadline-passed"],
    ]);

    const old = applyCollectedPartition(
      [job("old", { checkedAt: "2026-07-01T12:00:00.000Z" })],
      partition({ status: "failed" }),
      NOW,
    );
    expect([...old.removals]).toEqual([
      ["test-source:old", "evidence-too-old"],
    ]);
  });

  it(`drops a failing source's retained postings ${MAX_RETAINED_SOURCE_AGE_DAYS} days after its last success`, () => {
    // West Herr, 2026-10-16: observed 0 while 42 retained postings stayed up.
    const lastSuccess = (days: number) =>
      new Date(NOW.getTime() - days * 86_400_000).toISOString();
    const failed = partition({
      status: "failed",
      reason: "WordPress REST response was not valid JSON",
    });

    const recent = applyCollectedPartition(
      [job("a", { checkedAt: lastSuccess(4) }), job("b")],
      failed,
      NOW,
    );
    expect(recent.run.status).toBe("retained");
    expect(recent.jobs).toHaveLength(2);

    const aged = applyCollectedPartition(
      [
        job("a", { checkedAt: lastSuccess(6) }),
        job("b", { checkedAt: lastSuccess(6) }),
      ],
      failed,
      NOW,
    );
    expect(aged.jobs).toEqual([]);
    expect(aged.run).toMatchObject({
      status: "failed",
      published: 0,
      previous: 2,
      reason:
        "WordPress REST response was not valid JSON; dropped 2 retained postings: no successful scan in 5 days",
    });
    expect([...aged.removals]).toEqual([
      ["test-source:a", "evidence-too-old"],
      ["test-source:b", "evidence-too-old"],
    ]);
  });

  it("keeps a failing source's last success after its postings age out", () => {
    // M&T, 2026-11-19: a Workday wall aged its postings out, and the run
    // record then said the source had never been read.
    const sixDaysAgo = new Date(NOW.getTime() - 6 * 86_400_000).toISOString();
    const failed = partition({ status: "failed", reason: "bot challenge" });

    const dropped = applyCollectedPartition(
      [job("a", { checkedAt: sixDaysAgo })],
      failed,
      NOW,
    );
    expect(dropped.run).toMatchObject({
      status: "failed",
      lastSuccessfulAt: sixDaysAgo,
    });

    const nextDay = applyCollectedPartition([], failed, NOW, dropped.run);
    expect(nextDay.run.lastSuccessfulAt).toBe(sixDaysAgo);

    const neverRead = applyCollectedPartition([], failed, NOW);
    expect(neverRead.run.lastSuccessfulAt).toBeNull();
  });

  it("publishes only 43North postings placed in WNY", () => {
    const placed = (id: string, place: string): PublishedJob => {
      const base = job(id);
      return {
        ...base,
        sourceId: FORTY_THREE_NORTH_SOURCE.sourceId,
        id: `${FORTY_THREE_NORTH_SOURCE.sourceId}:${id}`,
        location: {
          ...base.location,
          original: place,
          display: place,
          city: null,
          region: null,
          postalCode: null,
          country: null,
        },
      };
    };
    // Motive and Hypercare listings from the 2026-10-16 audit.
    const pakistan = placed("8021088002", "Remote - Islamabad & Lahore");
    const toronto = placed("18555", "Toronto, Ontario, Canada");
    const buffalo = placed("37612", "Buffalo, NY, USA; New York, NY, USA");

    const result = applyCollectedPartition(
      [pakistan, buffalo],
      partition({
        sourceId: FORTY_THREE_NORTH_SOURCE.sourceId,
        organization: "43North",
        collector: "consider",
        authoritative: false,
        jobs: [pakistan, toronto, buffalo],
        observed: 3,
      }),
      NOW,
    );

    expect(result.jobs.map((entry) => entry.externalId)).toEqual(["37612"]);
    expect(result.run).toMatchObject({ status: "healthy", published: 1 });
    expect([...result.removals]).toEqual([
      [`${FORTY_THREE_NORTH_SOURCE.sourceId}:8021088002`, "outside-region"],
    ]);
  });

  it("lists a 43North portfolio company's US-remote posting and drops other remote ones", () => {
    const remote = (id: string, place: string, country: string | null) => {
      const base = job(id);
      return {
        ...base,
        sourceId: FORTY_THREE_NORTH_SOURCE.sourceId,
        id: `${FORTY_THREE_NORTH_SOURCE.sourceId}:${id}`,
        workMode: "remote" as const,
        location: {
          ...base.location,
          original: place,
          display: place,
          city: null,
          region: null,
          postalCode: null,
          country,
        },
      };
    };
    // Motive listings on the 2026-10-16 board.
    const us = remote("us", "United States - Remote", "US");
    const canada = remote("ca", "Canada - Remote", "CA");
    const anywhere = remote("any", "Remote job", null);

    const result = applyCollectedPartition(
      [],
      partition({
        sourceId: FORTY_THREE_NORTH_SOURCE.sourceId,
        organization: "43North",
        collector: "consider",
        authoritative: false,
        jobs: [us, canada, anywhere],
        observed: 3,
      }),
      NOW,
    );

    expect(result.jobs.map((entry) => entry.externalId)).toEqual(["us"]);
  });

  it("reports every removed job with its reason, defaulting to unexplained", () => {
    const report = summarizeRemovals(
      [job("a"), job("b"), job("c")],
      [job("c")],
      new Map([["test-source:a", "detail-gone"]]),
    );

    expect(report.byReason).toEqual({ "detail-gone": 1, unexplained: 1 });
    expect(report.jobs).toEqual([
      {
        id: "test-source:a",
        sourceId: "test-source",
        title: "Technician a",
        reason: "detail-gone",
        lastCheckedAt: NOW.toISOString(),
        deadline: null,
      },
      expect.objectContaining({ id: "test-source:b", reason: "unexplained" }),
    ]);
  });

  it("blocks a large drop only when the removals are unexplained", () => {
    const baseline = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"].map(
      (id) => job(id),
    );
    const published = baseline.slice(0, 5);
    const removed = baseline.slice(5).map((entry) => entry.id ?? "");

    expect(aggregateDropError(baseline, published, new Map())).toMatch(
      /fell by more than 30%/,
    );
    expect(
      aggregateDropError(
        baseline,
        published,
        new Map(
          removed.map(
            (id) => [id, "absent-from-authoritative-source"] as const,
          ),
        ),
      ),
    ).toBeNull();
    expect(
      aggregateDropError(
        baseline,
        published,
        new Map(removed.map((id) => [id, "absent-from-listing"] as const)),
      ),
    ).toMatch(/fell by more than 30%/);
  });
});

describe("suspicious source drop", () => {
  const many = (count: number, employers = 1) =>
    Array.from({ length: count }, (_, index) =>
      job(`j${index}`, {
        employer: `Employer ${index % employers}`,
        canonicalEmployer: `employer ${index % employers}`,
      }),
    );

  it("flags a source that loses more than 15% of its postings", () => {
    expect(suspiciousSourceDrop(many(20), many(17))).toBeNull();
    expect(suspiciousSourceDrop(many(20), many(16))).toMatch(
      /^suspicious drop \(postings 20 to 16\)/u,
    );
  });

  it("flags a source that loses more than 25% of its employers", () => {
    // 43North, 2026-10-17: 36 employers fell to 10.
    expect(suspiciousSourceDrop(many(8, 4), many(8, 3))).toBeNull();
    expect(suspiciousSourceDrop(many(16, 8), many(16, 5))).toMatch(
      /employers 8 to 5/u,
    );
  });

  it("leaves small sources to ordinary churn", () => {
    expect(SOURCE_DROP_LIMITS.postings.minimum).toBe(20);
    expect(suspiciousSourceDrop(many(10), many(3))).toBeNull();
    expect(suspiciousSourceDrop(many(5), many(2))).toBeNull();
    expect(suspiciousSourceDrop(many(4), many(0))).toBeNull();
    expect(suspiciousSourceDrop(many(9, 3), many(9, 1))).toBeNull();
  });

  it("flags a small source that collapses", () => {
    expect(suspiciousSourceDrop(many(15), many(1))).toMatch(
      /^suspicious drop \(postings 15 to 1\)/u,
    );
    expect(suspiciousSourceDrop(many(10), many(2))).toMatch(
      /postings 10 to 2/u,
    );
    expect(suspiciousSourceDrop(many(5), many(1))).toMatch(/postings 5 to 1/u);
    expect(suspiciousSourceDrop(many(19), many(6))).toBeNull();
    expect(suspiciousSourceDrop(many(19), many(5))).toMatch(
      /postings 19 to 5/u,
    );
  });

  it("keeps the previous postings and names the drop until a person accepts it", () => {
    const previous = many(30);
    const partition: CollectedSourcePartition = {
      sourceId: "test-source",
      organization: "Test Employer",
      collector: "workday-cxs",
      attemptedAt: NOW.toISOString(),
      status: "complete",
      jobs: many(10),
      observed: 10,
      reason: null,
      authoritative: true,
    };

    const flagged = applyCollectedPartition(previous, partition, NOW);
    expect(flagged.run.status).toBe("retained");
    expect(flagged.run.reason).toMatch(
      /^suspicious drop \(postings 30 to 10\)/u,
    );
    expect(flagged.jobs).toHaveLength(30);

    const accepted = applyCollectedPartition(
      previous,
      { ...partition, allowLargeDrop: true },
      NOW,
    );
    expect(accepted.run.status).toBe("healthy");
    expect(accepted.jobs).toHaveLength(10);
  });

  it("does not count postings that closed on evidence", () => {
    const previous = [
      ...many(20),
      ...Array.from({ length: 10 }, (_, index) =>
        job(`late${index}`, { deadline: "2026-08-01" }),
      ),
    ];
    const result = applyCollectedPartition(
      previous,
      {
        sourceId: "test-source",
        organization: "Test Employer",
        collector: "workday-cxs",
        attemptedAt: NOW.toISOString(),
        status: "complete",
        jobs: many(20),
        observed: 20,
        reason: null,
        authoritative: true,
      },
      NOW,
    );
    expect(result.run.status).toBe("healthy");
  });
});
