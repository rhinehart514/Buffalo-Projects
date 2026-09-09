import { toPublicJob } from "@/jobs/searchHelpers";
import { describe, expect, it } from "vitest";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import type { NormalizedJobPosting } from "@/jobs/types";

import {
  InvalidJobSearchCursorError,
  JOB_SEARCH_DEFAULT_LIMIT,
  searchPublishedJobs,
  type JobSearchQuery,
} from "../jobSearchService";

const NOW = new Date("2026-08-26T18:00:00.000Z");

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

function seedPosting(): NormalizedJobPosting {
  const posting = PUBLISHED_JOBS_SNAPSHOT.jobs[0];
  if (!posting) {
    throw new Error("The published jobs snapshot needs at least one posting");
  }
  return posting;
}

describe("published Jobs search", () => {
  it("uses the cursor to continue without repeating the previous page", async () => {
    const first = await searchPublishedJobs(query({ limit: 2 }), { now: NOW });
    const second = await searchPublishedJobs(
      query({ cursor: first.pagination.nextCursor, limit: 2 }),
      { now: NOW },
    );

    expect(second.pagination.cursor).toBe("provided");
    expect(
      second.jobs.some((job) =>
        first.jobs.some((previous) => previous.id === job.id),
      ),
    ).toBe(false);
  });

  it.each([
    ["text", { search: "tapecon" }, 5],
    ["location", { location: "buffalo" }, 336],
    ["sector", { sector: "healthcare" }, 129],
    ["work mode", { workMode: "hybrid" }, 65],
    ["source tier", { sourceTier: "official-public" }, 133],
    ["compensation period", { compensationPeriod: "year" }, 187],
    ["minimum disclosed pay", { minPay: 1 }, 0],
    ["new since", { newSince: new Date("2026-08-21T00:00:00.000Z") }, 48],
  ] as const)(
    "filters by %s using the published corpus",
    async (_label, filters, expected) => {
      const result = await searchPublishedJobs(query(filters), { now: NOW });

      expect(result.pagination.totalMatching).toBe(expected);
      expect(result.coverage.matchingPostingCount).toBe(expected);
    },
  );

  it.each(["", "not-a-cursor", "eyJ0aWUiOjF9"])(
    "rejects an invalid cursor (%s)",
    async (cursor) => {
      await expect(
        searchPublishedJobs(query({ cursor }), { now: NOW }),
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
