import { toPublicJob } from "@/jobs/searchHelpers";
import { describe, expect, it } from "vitest";

import { normalizeJobPosting } from "@/jobs/normalize";
import type {
  PublishedJob,
  PublishedJobsSnapshot,
} from "@/jobs/publishedSnapshot";

import {
  InvalidJobSearchCursorError,
  JOB_SEARCH_DEFAULT_LIMIT,
  searchPublishedJobs,
  type JobSearchQuery,
} from "../jobSearchService";

const NOW = new Date("2026-08-26T18:00:00.000Z");
const CHECKED_AT = "2026-08-26T17:00:00.000Z";

function query(overrides: Partial<JobSearchQuery> = {}): JobSearchQuery {
  return {
    search: null,
    location: null,
    opportunityKind: null,
    sector: null,
    workMode: null,
    sourceTier: null,
    minPay: null,
    compensationPeriod: null,
    newSince: null,
    cursor: null,
    limit: JOB_SEARCH_DEFAULT_LIMIT,
    ...overrides,
  };
}

function posting(
  externalId: string,
  overrides: Partial<PublishedJob> = {},
): PublishedJob {
  const normalized = normalizeJobPosting({
    source: {
      sourceId: "fixture-source",
      organization: "Fixture Careers",
      sourceUrl: "https://example.com/careers",
      sourceTier: "canonical-employer",
      sector: "manufacturing",
      geography: "Buffalo, NY",
      platform: "Fixture ATS",
      verifiedAt: CHECKED_AT,
    },
    sourceId: "fixture-source",
    externalId,
    title: `Fixture role ${externalId}`,
    employer: "Fixture Employer",
    url: `https://example.com/jobs/${externalId}`,
    applicationUrl: `https://example.com/jobs/${externalId}/apply`,
    location: "Buffalo, NY",
    opportunityKind: "job",
    sector: "manufacturing",
    sourceTier: "canonical-employer",
    freshness: "current",
  });
  return {
    ...normalized,
    checkedAt: CHECKED_AT,
    evidenceBasis: "checked-at-source",
    ...overrides,
  };
}

const FIXTURE_JOBS = [
  posting("welder", {
    title: "Tapecon welder",
    postedAt: "2026-08-25T12:00:00.000Z",
    compensation: {
      original: "$25/hour",
      currency: "USD",
      min: 25,
      max: 30,
      period: "hour",
      provenance: "disclosed",
      annualMin: null,
      annualMax: null,
      annualization: "not_available",
    },
  }),
  posting("nurse", {
    title: "Nurse analyst",
    location: {
      original: "Amherst, NY",
      display: "Amherst, NY",
      city: "Amherst",
      region: "NY",
      country: "US",
    },
    sector: "healthcare",
    workMode: "hybrid",
    sourceTier: "official-public",
    opportunityKind: "job",
    postedAt: "2026-08-20T12:00:00.000Z",
    compensation: {
      original: "$70,000/year",
      currency: "USD",
      min: 70_000,
      max: 80_000,
      period: "year",
      provenance: "disclosed",
      annualMin: 70_000,
      annualMax: 80_000,
      annualization: "annual",
    },
  }),
  posting("intern", {
    title: "Software intern",
    opportunityKind: "internship",
    sector: "technology",
    workMode: "remote",
    postedAt: "2026-08-15T12:00:00.000Z",
  }),
  posting("designer", {
    title: "Product designer",
    postedAt: null,
  }),
];

function snapshot(
  jobs: PublishedJob[] = FIXTURE_JOBS,
  checkedAt = CHECKED_AT,
): PublishedJobsSnapshot {
  return {
    schemaVersion: 1,
    generatedAt: checkedAt,
    jobs,
    coverage: {
      activePostingCount: jobs.length,
      sourceReportedPostingCount: 0,
      checkedPostingCount: jobs.length,
      retainedPostingCount: 0,
      sourceCount: 1,
      healthySourceCount: 1,
      retainedSourceCount: 0,
      failedSourceCount: 0,
    },
    sourceRuns: [
      {
        sourceId: "fixture-source",
        organization: "Fixture Careers",
        collector: "fixture",
        status: "healthy",
        attemptedAt: checkedAt,
        lastSuccessfulAt: checkedAt,
        observed: jobs.length,
        published: jobs.length,
        previous: jobs.length,
        reason: null,
      },
    ],
  };
}

describe("published Jobs search", () => {
  it("uses the cursor to continue without repeating the previous page", async () => {
    const fixture = snapshot();
    const first = await searchPublishedJobs(query({ limit: 2 }), {
      now: NOW,
      snapshot: fixture,
    });
    const second = await searchPublishedJobs(
      query({ cursor: first.pagination.nextCursor, limit: 2 }),
      { now: NOW, snapshot: fixture },
    );

    expect(second.pagination.cursor).toBe("provided");
    expect(
      second.jobs.some((job) =>
        first.jobs.some((previous) => previous.id === job.id),
      ),
    ).toBe(false);
  });

  it.each([
    ["text", { search: "tapecon" }, 1],
    ["location", { location: "buffalo" }, 3],
    ["opportunity kind", { opportunityKind: "internship" }, 1],
    ["sector", { sector: "healthcare" }, 1],
    ["work mode", { workMode: "hybrid" }, 1],
    ["source tier", { sourceTier: "official-public" }, 1],
    ["compensation period", { compensationPeriod: "year" }, 1],
    ["minimum disclosed pay", { minPay: 50_000 }, 1],
    ["new since", { newSince: new Date("2026-08-21T00:00:00.000Z") }, 1],
  ] as const)(
    "filters by %s using the published corpus",
    async (_label, filters, expected) => {
      const result = await searchPublishedJobs(query(filters), {
        now: NOW,
        snapshot: snapshot(),
      });

      expect(result.pagination.totalMatching).toBe(expected);
      expect(result.coverage.matchingPostingCount).toBe(expected);
    },
  );

  it("withholds an expired corpus and reports its source as stale", async () => {
    const fixture = snapshot();
    fixture.generatedAt = "2026-09-10T17:59:00.000Z";
    const result = await searchPublishedJobs(query(), {
      now: new Date("2026-09-10T18:00:00.000Z"),
      snapshot: fixture,
    });

    expect(result.jobs).toEqual([]);
    expect(result.coverage).toMatchObject({
      checkedAt: CHECKED_AT,
      activePostingCount: 0,
      healthySourceCount: 0,
      staleSourceCount: 1,
    });
  });

  it.each(["", "not-a-cursor", "eyJ0aWUiOjF9"])(
    "rejects an invalid cursor (%s)",
    async (cursor) => {
      await expect(
        searchPublishedJobs(query({ cursor }), { now: NOW }),
      ).rejects.toBeInstanceOf(InvalidJobSearchCursorError);
    },
  );

  it("projects source-backed fields while hiding unreviewed images and unsafe links", () => {
    const seed = FIXTURE_JOBS[0]!;
    const projected = toPublicJob(
      {
        ...seed,
        url: "javascript:alert(1)",
        applicationUrl: seed.applicationUrl,
        compensation: {
          original: "$25/hour",
          currency: "USD",
          min: 25,
          max: 30,
          period: "hour",
          provenance: "disclosed",
          annualMin: null,
          annualMax: null,
          annualization: "not_available",
        },
        image: {
          url: "https://images.example/job.png",
          sourceUrl: "javascript:alert(1)",
          provenance: "employer",
          reviewState: "reviewed",
        },
        location: {
          ...seed.location,
          city: "Buffalo",
          region: "NY",
          country: "US",
        },
        source: {
          ...seed.source,
          sourceUrl: "not-a-url",
          careersUrl: "https://example.com/careers",
          image: {
            ...seed.source.image,
            url: "https://images.example/source.png",
            sourceUrl: "https://example.com/source",
            reviewState: "reviewed",
          },
        },
      },
      "2026-08-26T18:00:00.000Z",
    );

    expect(projected).toMatchObject({
      url: null,
      sourceUrl: null,
      location: { display: "Buffalo, NY, US" },
      compensation: { min: 25, period: "hour" },
      image: { sourceUrl: null, reviewState: "reviewed" },
      source: { sourceUrl: null, careersUrl: "https://example.com/careers" },
    });
  });
});
