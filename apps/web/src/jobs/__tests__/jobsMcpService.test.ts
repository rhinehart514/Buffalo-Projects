import "@/test/pinJobsSnapshotClock";

import { searchJobsMcpInputSchema } from "@buffalo/schema";
import "@/lib/http/testRobots";

import { describe, expect, it, vi } from "vitest";

import {
  interpretedJobFilters,
  listJobSourcesMcpOutputSchema,
  searchJobsForMcp,
  searchJobsMcpOutputSchema,
  toAgentJob,
} from "../jobsMcpService";
import {
  getPublishedJobById,
  listPublishedJobSources,
} from "../jobSearchService";

import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { buildLocalSearchIntent } from "@/map/publicSearch";
import type { PublicSearchJev } from "@/map/publicSearchJev";
import { fakeJevAnswers } from "@/test/fakeJevAnswers";
import { publishedJob } from "@/jobs/facts";
import { normalizeJobPosting } from "@/jobs/normalize";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import type {
  PublishedJob,
  PublishedJobsSnapshot,
} from "@/jobs/publishedSnapshot";

const noKey: PublicSearchJev = { run: null, spendBudget: async () => true };
const NOW = new Date("2026-08-26T18:00:00.000Z");

function fixtureJob(
  id: string,
  title: string,
  city: string,
  sector: PublishedJob["sector"],
  workMode: PublishedJob["workMode"],
  degree: PublishedJob["classified"]["degree"] = null,
): PublishedJob {
  const job = publishedJob(
    normalizeJobPosting({
      id,
      title,
      employer: "Fixture employer",
      location: { city, region: "NY", country: "US" },
      sector,
      workMode,
      opportunityKind: "job",
      employmentType: "full_time",
      freshness: "current",
      applicationUrl: `https://example.invalid/jobs/${id}`,
      sourceTier: "canonical-employer",
      source: {
        sourceId: "fixture-source",
        organization: "Fixture employer",
        sourceUrl: "https://example.invalid/jobs",
        sourceTier: "canonical-employer",
        sector,
        verifiedAt: NOW.toISOString(),
      },
    }),
    NOW.toISOString(),
    "checked-at-source",
  );
  return { ...job, classified: { ...job.classified, degree } };
}

const FIXTURE_SNAPSHOT: PublishedJobsSnapshot = {
  schemaVersion: 3,
  generatedAt: NOW.toISOString(),
  jobs: [
    fixtureJob(
      "hospital-no-degree",
      "Hospital orderly",
      "Buffalo",
      "healthcare",
      "onsite",
      { value: "not_required", confidence: 0.97 },
    ),
    fixtureJob(
      "hospital-degree",
      "Hospital physician",
      "Buffalo",
      "healthcare",
      "onsite",
      { value: "required", confidence: 0.97 },
    ),
    fixtureJob(
      "hospital-unknown-degree",
      "Hospital helper",
      "Buffalo",
      "healthcare",
      "onsite",
    ),
    fixtureJob(
      "amherst-onsite",
      "Warehouse assistant",
      "Amherst",
      "technology",
      "onsite",
    ),
    fixtureJob(
      "amherst-remote",
      "Software developer",
      "Amherst",
      "technology",
      "remote",
    ),
  ],
  coverage: {
    activePostingCount: 5,
    sourceReportedPostingCount: 5,
    checkedPostingCount: 5,
    retainedPostingCount: 0,
    sourceCount: 1,
    healthySourceCount: 1,
    retainedSourceCount: 0,
    failedSourceCount: 0,
  },
  sourceRuns: [
    {
      sourceId: "fixture-source",
      organization: "Fixture employer",
      collector: "fixture",
      status: "healthy",
      attemptedAt: NOW.toISOString(),
      lastSuccessfulAt: NOW.toISOString(),
      observed: 5,
      published: 5,
      previous: 0,
      reason: null,
    },
  ],
};
const searchOptions = { now: NOW, snapshot: FIXTURE_SNAPSHOT };

describe("jobs MCP output contract", () => {
  it("keeps uncertain pay wording without presenting parsed amounts as employer facts", () => {
    const job = getPublishedJobById(
      "fixture-source:hospital-no-degree",
      searchOptions,
    )!;
    const compensation = {
      ...job.compensation,
      original: "$60,000 to $63,000 per year",
      currency: "PER",
      min: 60_000,
      max: 63_000,
      period: "week" as const,
      provenance: "unknown" as const,
    };
    expect(toAgentJob({ ...job, compensation }).compensation).toEqual({
      display: "$60,000 to $63,000 per year",
      currency: null,
      min: null,
      max: null,
      period: "unknown",
      provenance: "unknown",
    });
    expect(
      toAgentJob({
        ...job,
        compensation: {
          ...compensation,
          currency: "USD",
          period: "year",
          provenance: "disclosed",
        },
      }).compensation,
    ).toEqual({
      display: "$60,000 to $63,000 per year",
      currency: "USD",
      min: 60_000,
      max: 63_000,
      period: "year",
      provenance: "disclosed",
    });
  });

  it("matches every fixture search result and source list", async () => {
    const result = await searchJobsForMcp(
      searchJobsMcpInputSchema.parse({ limit: 50 }),
      noKey,
      searchOptions,
    );
    expect(result.jobs).toHaveLength(5);
    expect(result.interpreted).toBeNull();
    expect(searchJobsMcpOutputSchema.safeParse(result).success).toBe(true);
    const sources = listPublishedJobSources(searchOptions);
    expect(sources.sources).toHaveLength(1);
    expect(listJobSourcesMcpOutputSchema.safeParse(sources).success).toBe(true);
    // Each source carries its scorecard row; a fixture source no audit sampled says so.
    expect(sources.sources[0]?.quality).toMatchObject({
      postings: FIXTURE_SNAPSHOT.jobs.length,
      audit: { status: "not-yet-audited" },
    });
  });

  it("lists sources compactly by default and adds quality only on request", () => {
    const summary = listPublishedJobSources({
      ...searchOptions,
      detail: "summary",
    });
    expect(summary.sources).toHaveLength(1);
    expect(summary.sources[0]).not.toHaveProperty("quality");
    expect(summary.sources[0]).toMatchObject({
      organization: "Fixture employer",
      status: "healthy",
      publishedPostingCount: 5,
    });
    expect(listJobSourcesMcpOutputSchema.safeParse(summary).success).toBe(true);
    const full = listPublishedJobSources({ ...searchOptions, detail: "full" });
    expect(full.sources[0]?.quality).not.toBeUndefined();
  });

  it("returns a valid empty result when a snapshot has no matching jobs", async () => {
    const result = await searchJobsForMcp(
      searchJobsMcpInputSchema.parse({ sector: "finance_insurance" }),
      noKey,
      searchOptions,
    );
    expect(result.jobs).toEqual([]);
    expect(searchJobsMcpOutputSchema.safeParse(result).success).toBe(true);
  });

  it("says a named employer was not read instead of reporting no openings", async () => {
    const snapshot = {
      ...FIXTURE_SNAPSHOT,
      sourceRuns: [
        {
          sourceId: "m-and-t",
          organization: "M&T Bank",
          collector: "workday-cxs",
          status: "failed" as const,
          attemptedAt: NOW.toISOString(),
          lastSuccessfulAt: "2026-08-18T12:00:00.000Z",
          observed: 0,
          published: 0,
          previous: 0,
          reason:
            "mtb.wd5.myworkdayjobs.com answered with a Cloudflare bot challenge",
        },
      ],
    };
    const result = await searchJobsForMcp(
      searchJobsMcpInputSchema.parse({ employer: "M&T Bank" }),
      noKey,
      { now: NOW, snapshot },
    );
    expect(result.jobs).toEqual([]);
    expect(result.unreadSources).toEqual([
      expect.objectContaining({
        organization: "M&T Bank",
        status: "failed",
        lastSuccessfulAt: "2026-08-18T12:00:00.000Z",
      }),
    ]);
    expect(searchJobsMcpOutputSchema.safeParse(result).success).toBe(true);
  });

  it("dates each job by when Buffalo Projects first published it", async () => {
    const options = { now: new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt) };
    const result = await searchJobsForMcp(
      searchJobsMcpInputSchema.parse({ limit: 50 }),
      noKey,
      options,
    );
    const [newest] = result.jobs;
    expect(newest?.id).toBeTruthy();
    expect(newest?.firstSeenAt).toBe(
      FIRST_SEEN_LEDGER.jobs[newest?.id ?? ""]?.firstSeenAt,
    );
    const firstSeen = result.jobs.map((job) => job.firstSeenAt);
    expect(firstSeen).toEqual([...firstSeen].sort().reverse());
    expect(getPublishedJobById(newest?.id ?? "", options)?.firstSeenAt).toBe(
      newest?.firstSeenAt,
    );

    // A scout that passes the snapshot its last search read sees nothing
    // until a refresh adds openings.
    const again = await searchJobsForMcp(
      searchJobsMcpInputSchema.parse({ newSince: result.coverage.checkedAt }),
      noKey,
      options,
    );
    expect(again.pagination.totalMatching).toBe(0);
  });
});

describe("plain-language search_jobs", () => {
  it("runs Jev's interpretation into typed filters and reports them", async () => {
    const run = fakeJevAnswers((request) =>
      "goal" in request.questions
        ? { sector_healthcare: 0.95, layer_job: 0.97 }
        : {},
    );
    const spendBudget = vi.fn(async () => true);

    const result = await searchJobsForMcp(
      searchJobsMcpInputSchema.parse({
        query: "hospital jobs with no degree",
        limit: 50,
      }),
      { run, spendBudget },
      searchOptions,
    );

    expect(result.interpreted).toMatchObject({
      mode: "jev",
      filters: {
        words: "hospital",
        sector: "healthcare",
        noDegreeRequired: true,
      },
    });
    expect(spendBudget).toHaveBeenCalledTimes(1);
    expect(result.jobs.map((job) => job.id)).toEqual([
      "fixture-source:hospital-no-degree",
    ]);
    expect(searchJobsMcpOutputSchema.safeParse(result).success).toBe(true);
    for (const job of result.jobs) {
      expect(job.sector).toBe("healthcare");
      expect(job.attributes.degree?.value).not.toBe("required");
      expect(job.attributes.degree).not.toBeNull();
    }
  });

  it("drops typed words that match nothing, keeps the filters, and says so", async () => {
    const run = fakeJevAnswers((request) =>
      "goal" in request.questions
        ? { sector_healthcare: 0.95, layer_job: 0.97 }
        : {},
    );
    const result = await searchJobsForMcp(
      searchJobsMcpInputSchema.parse({
        query: "hospital surgeon jobs",
        limit: 50,
      }),
      { run, spendBudget: async () => true },
      searchOptions,
    );
    const words = result.interpreted?.filters.words;
    expect(words).toBeTruthy();
    expect(result.interpreted?.relaxed?.droppedWords).toBe(words);
    expect(result.jobs.length).toBeGreaterThan(0);
    for (const job of result.jobs) {
      expect(job.sector).toBe("healthcare");
    }
    expect(searchJobsMcpOutputSchema.safeParse(result).success).toBe(true);
  });

  it("pages through a relaxed search with the same query", async () => {
    const run = fakeJevAnswers((request) =>
      "goal" in request.questions
        ? { sector_healthcare: 0.95, layer_job: 0.97 }
        : {},
    );
    const jev = { run, spendBudget: async () => true };
    const query = { query: "hospital surgeon jobs", limit: 1 };
    const ask = (input: {
      query: string;
      limit: number;
      cursor?: string | null;
    }) =>
      searchJobsForMcp(
        searchJobsMcpInputSchema.parse(input),
        jev,
        searchOptions,
      );
    const first = await ask(query);
    expect(first.jobs).toHaveLength(1);
    expect(first.pagination.hasMore).toBe(true);
    const nextCursor = first.pagination.nextCursor;
    expect(nextCursor).toBeTruthy();
    const second = await ask({ ...query, cursor: nextCursor });
    expect(second.jobs).toHaveLength(1);
    expect(second.interpreted?.relaxed).toBeDefined();
    expect(second.jobs[0]?.id).not.toBe(first.jobs[0]?.id);
  });

  it("keeps the warning for a named source it could not read when it relaxes", async () => {
    const snapshot = {
      ...FIXTURE_SNAPSHOT,
      sourceRuns: [
        ...FIXTURE_SNAPSHOT.sourceRuns,
        {
          sourceId: "kaleida",
          organization: "Kaleida",
          collector: "workday-cxs",
          status: "failed" as const,
          attemptedAt: NOW.toISOString(),
          lastSuccessfulAt: "2026-08-18T12:00:00.000Z",
          observed: 0,
          published: 0,
          previous: 0,
          reason: "answered with a bot challenge",
        },
      ],
    };
    const run = fakeJevAnswers((request) =>
      "goal" in request.questions
        ? { sector_healthcare: 0.95, layer_job: 0.97 }
        : {},
    );
    const result = await searchJobsForMcp(
      searchJobsMcpInputSchema.parse({ query: "kaleida jobs", limit: 50 }),
      { run, spendBudget: async () => true },
      { now: NOW, snapshot },
    );
    expect(result.interpreted?.filters.words).toBe("kaleida");
    expect(result.interpreted?.relaxed).toBeDefined();
    expect(result.unreadSources).toEqual([
      expect.objectContaining({ organization: "Kaleida", status: "failed" }),
    ]);
  });

  it("does not relax a search whose words matched", async () => {
    const result = await searchJobsForMcp(
      searchJobsMcpInputSchema.parse({ query: "hospital jobs", limit: 50 }),
      noKey,
      searchOptions,
    );
    expect(result.jobs.length).toBeGreaterThan(0);
    expect(result.interpreted?.relaxed).toBeUndefined();
  });

  it("interprets locally without a key, and explicit filters win", async () => {
    const result = await searchJobsForMcp(
      searchJobsMcpInputSchema.parse({
        query: "remote jobs near amherst",
        workMode: "onsite",
        limit: 50,
      }),
      noKey,
      searchOptions,
    );

    expect(result.interpreted).toMatchObject({
      mode: "local",
      filters: {
        workMode: "remote",
        location: "amherst",
      },
    });
    expect(result.jobs.map((job) => job.id)).toEqual([
      "fixture-source:amherst-onsite",
    ]);
    for (const job of result.jobs) {
      expect(job.workMode).toBe("onsite");
      expect(job.location.display?.toLowerCase()).toContain("amherst");
    }
  });

  it("keeps only words the person typed, never the parser's expansions", () => {
    const query = "design jobs";
    const intent = buildLocalSearchIntent(query);

    expect(intent.roleTerms).toEqual(expect.arrayContaining(["designer"]));
    expect(interpretedJobFilters(query, intent)).toEqual({ words: "design" });
  });

  it("reads a pay floor as annual pay", () => {
    const query = "jobs that pay at least 60k near amherst";

    expect(interpretedJobFilters(query, buildLocalSearchIntent(query))).toEqual(
      { location: "amherst", minAnnualPay: 60_000 },
    );
  });

  it("leaves entry-level, a preference, to an explicit seniority", () => {
    const query = "entry level software jobs";

    expect(interpretedJobFilters(query, buildLocalSearchIntent(query))).toEqual(
      { words: "software", sector: "technology" },
    );
  });
});
