import { toPublicJob } from "@/jobs/searchHelpers";
import { publishedJob } from "@/jobs/facts";
import { normalizeJobPosting } from "@/jobs/normalize";
import { describe, expect, it } from "vitest";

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

function fixturePosting(
  id: string,
  overrides: Parameters<typeof normalizeJobPosting>[0] = {},
  facts: Partial<PublishedJob["facts"]> = {},
): PublishedJob {
  const job = publishedJob(
    normalizeJobPosting({
      id,
      externalId: id,
      title: `Fixture opening ${id}`,
      employer: "Fixture employer",
      applicationUrl: `https://example.com/jobs/${id}`,
      location: { city: "Rochester", region: "NY", country: "US" },
      opportunityKind: "job",
      sector: "technology",
      workMode: "onsite",
      sourceTier: "canonical-employer",
      employmentType: "full_time",
      freshness: "current",
      postedAt: "2026-08-20T12:00:00.000Z",
      source: {
        sourceId: `source-${id}`,
        organization: "Fixture source",
        sourceUrl: `https://example.com/sources/${id}`,
        sourceTier: "canonical-employer",
        sector: "technology",
        verifiedAt: "2026-08-26T17:00:00.000Z",
      },
      ...overrides,
    }),
    "2026-08-26T17:00:00.000Z",
    "checked-at-source",
  );
  return { ...job, facts: { ...job.facts, ...facts } };
}

const FIXTURE_SNAPSHOT: PublishedJobsSnapshot = {
  schemaVersion: 2,
  generatedAt: "2026-08-26T18:00:00.000Z",
  jobs: [
    fixturePosting("text", { title: "Tapecon operator" }),
    fixturePosting("location", {
      location: { city: "Buffalo", region: "NY", country: "US" },
    }),
    fixturePosting("sector", { sector: "healthcare" }),
    fixturePosting("work-mode", { workMode: "hybrid" }),
    fixturePosting("source-tier", { sourceTier: "official-public" }),
    fixturePosting("pay", {
      compensation: {
        original: "$80,000 per year",
        min: 80_000,
        max: 90_000,
        period: "year",
        currency: "USD",
        provenance: "disclosed",
      },
    }),
    fixturePosting(
      "no-degree",
      {},
      {
        degree: {
          value: { requirement: "not_required", level: null },
          quote: "No degree required",
          origin: "description",
        },
        skills: [{ value: "python", quote: "Python" }],
      },
    ),
    fixturePosting("new-since", {
      postedAt: "2026-08-22T12:00:00.000Z",
    }),
    fixturePosting("second-page", {
      postedAt: "2026-08-19T12:00:00.000Z",
    }),
  ],
  coverage: {
    activePostingCount: 9,
    sourceReportedPostingCount: 9,
    checkedPostingCount: 9,
    retainedPostingCount: 0,
    sourceCount: 9,
    healthySourceCount: 9,
    retainedSourceCount: 0,
    failedSourceCount: 0,
  },
  sourceRuns: [],
};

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
    payDisclosed: false,
    noDegreeRequired: false,
    skill: null,
    newSince: null,
    cursor: null,
    limit: JOB_SEARCH_DEFAULT_LIMIT,
    ...overrides,
  };
}

function seedPosting(): PublishedJob {
  const posting = FIXTURE_SNAPSHOT.jobs[0];
  if (!posting) {
    throw new Error("The published jobs snapshot needs at least one posting");
  }
  return posting;
}

describe("published Jobs search", () => {
  it("uses the cursor to continue without repeating the previous page", async () => {
    const first = await searchPublishedJobs(query({ limit: 2 }), {
      now: NOW,
      snapshot: FIXTURE_SNAPSHOT,
    });
    const second = await searchPublishedJobs(
      query({ cursor: first.pagination.nextCursor, limit: 2 }),
      { now: NOW, snapshot: FIXTURE_SNAPSHOT },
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
    ["text, matching word starts only", { search: "apecon" }, 0],
    ["location", { location: "buffalo" }, 1],
    ["sector", { sector: "healthcare" }, 1],
    ["work mode", { workMode: "hybrid" }, 1],
    ["source tier", { sourceTier: "official-public" }, 1],
    ["compensation period", { compensationPeriod: "year" }, 1],
    ["minimum disclosed pay", { minPay: 85_000 }, 0],
    ["disclosed pay at the minimum", { minPay: 80_000 }, 1],
    ["disclosed pay", { payDisclosed: true }, 1],
    ["no degree required", { noDegreeRequired: true }, 1],
    ["skill tag", { skill: "Python" }, 1],
    ["new since", { newSince: new Date("2026-08-21T00:00:00.000Z") }, 1],
  ] as const)(
    "filters by %s using the published corpus",
    async (_label, filters, expected) => {
      const result = await searchPublishedJobs(query(filters), {
        now: NOW,
        snapshot: FIXTURE_SNAPSHOT,
      });

      expect(result.pagination.totalMatching).toBe(expected);
      expect(result.coverage.matchingPostingCount).toBe(expected);
    },
  );

  it.each(["", "not-a-cursor", "eyJ0aWUiOjF9"])(
    "rejects an invalid cursor (%s)",
    async (cursor) => {
      await expect(
        searchPublishedJobs(query({ cursor }), {
          now: NOW,
          snapshot: FIXTURE_SNAPSHOT,
        }),
      ).rejects.toBeInstanceOf(InvalidJobSearchCursorError);
    },
  );

  it("projects source-backed fields while hiding unreviewed images and unsafe links", () => {
    const seed = seedPosting();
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
