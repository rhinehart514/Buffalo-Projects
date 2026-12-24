import "@/lib/http/testRobots";

import type { FirstSeenLedger } from "@/changes/firstSeen";
import { InvalidCursorError, toPublicJob } from "@/jobs/searchHelpers";
import { publishedJob } from "@/jobs/facts";
import { normalizeJobPosting } from "@/jobs/normalize";
import { describe, expect, it } from "vitest";

import type {
  PublishedJob,
  PublishedJobsSnapshot,
} from "@/jobs/publishedSnapshot";

import {
  JOB_SEARCH_DEFAULT_LIMIT,
  searchPublishedJobs,
  unreadEmployerSource,
  type JobSearchQuery,
} from "@/search/jobs/jobSearchService";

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

function classifiedPosting(
  id: string,
  classified: PublishedJob["classified"],
): PublishedJob {
  return {
    ...fixturePosting(id, {
      workMode: "unknown",
      postedAt: "2026-08-10T12:00:00.000Z",
    }),
    classified,
  };
}

const FIXTURE_SNAPSHOT: PublishedJobsSnapshot = {
  schemaVersion: 3,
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
      "python",
      {},
      {
        skills: [
          {
            value: "python",
            requirement: "required",
            quote: "Python required",
          },
        ],
      },
    ),
    fixturePosting("new-since", {
      postedAt: "2026-08-22T12:00:00.000Z",
    }),
    fixturePosting("undated", { postedAt: null }),
    fixturePosting("second-page", {
      postedAt: "2026-08-19T12:00:00.000Z",
    }),
    classifiedPosting("classified", {
      degree: { value: "not_required", confidence: 0.96 },
      workMode: { value: "unstated", confidence: 0.7 },
      seniority: { value: "entry", confidence: 0.94 },
      builderFit: { value: 0.67, confidence: 0.8 },
      occupation: {
        value: {
          code: "13-1161.00",
          title: "Market Research Analysts and Marketing Specialists",
        },
        confidence: 0.9,
      },
    }),
    classifiedPosting("builder", {
      degree: null,
      workMode: null,
      seniority: null,
      builderFit: { value: 1, confidence: 0.95 },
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

const INDEXED_AT = "2026-08-10T00:00:00.000Z";
const UNDATED_SEEN_AT = "2026-08-25T00:00:00.000Z";

/**
 * Everything was indexed on the 10th except "undated" (seen on the 25th) and
 * "new-since", which the ledger has not folded in yet, so it reads as first
 * seen at the snapshot's generatedAt.
 */
const FIXTURE_LEDGER: FirstSeenLedger = {
  updatedAt: UNDATED_SEEN_AT,
  events: {},
  jobs: Object.fromEntries(
    FIXTURE_SNAPSHOT.jobs
      .filter((job) => job.externalId !== "new-since")
      .map((job) => [
        job.id ?? "",
        {
          firstSeenAt:
            job.externalId === "undated" ? UNDATED_SEEN_AT : INDEXED_AT,
          removedAt: null,
        },
      ]),
  ),
};

const FIXTURE = {
  now: NOW,
  snapshot: FIXTURE_SNAPSHOT,
  ledger: FIXTURE_LEDGER,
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
    minAnnualPay: null,
    payDisclosed: false,
    noDegreeRequired: false,
    seniority: null,
    skill: null,
    occupation: null,
    techOnly: false,
    newSince: null,
    sort: "newest",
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
  it("filters by employment type, as /jobs/full-time and /jobs/part-time do", async () => {
    const snapshot: PublishedJobsSnapshot = {
      ...FIXTURE_SNAPSHOT,
      jobs: [
        ...FIXTURE_SNAPSHOT.jobs,
        fixturePosting("part-time", { employmentType: "part_time" }),
        fixturePosting("per-diem", { employmentType: "per_diem" }),
      ],
    };
    const ids = async (employmentType: JobSearchQuery["employmentType"]) =>
      (
        await searchPublishedJobs(query({ employmentType }), {
          ...FIXTURE,
          snapshot,
        })
      ).jobs.map((job) => job.externalId);

    expect(await ids("part_time")).toEqual(["part-time"]);
    expect(await ids("per_diem")).toEqual(["per-diem"]);
    const fullTime = await ids("full_time");
    expect(fullTime.length).toBeGreaterThan(0);
    expect(fullTime).not.toContain("part-time");
    expect((await ids(null)).length).toBe(fullTime.length + 2);
  });

  it("names a searched employer whose source could not be read", async () => {
    const run = (
      organization: string,
      status: "healthy" | "failed" | "retained",
      lastSuccessfulAt: string | null,
    ) => ({
      sourceId: `source-${organization}`,
      organization,
      collector: "workday-cxs",
      status,
      attemptedAt: NOW.toISOString(),
      lastSuccessfulAt,
      observed: 0,
      published: 0,
      previous: 0,
      reason: status === "healthy" ? null : "bot challenge",
    });
    const snapshot: PublishedJobsSnapshot = {
      ...FIXTURE_SNAPSHOT,
      sourceRuns: [
        run("M&T Bank", "failed", "2026-08-18T12:00:00.000Z"),
        run("Moog", "failed", null),
        run("Fixture source", "healthy", NOW.toISOString()),
      ],
    };

    const mt = await searchPublishedJobs(query({ employer: "M&T Bank" }), {
      ...FIXTURE,
      snapshot,
    });
    expect(mt.pagination.totalMatching).toBe(0);
    expect(mt.unreadSources).toEqual([
      {
        organization: "M&T Bank",
        status: "failed",
        lastSuccessfulAt: "2026-08-18T12:00:00.000Z",
        reason: "bot challenge",
      },
    ]);

    const healthy = await searchPublishedJobs(
      query({ employer: "Fixture source" }),
      { ...FIXTURE, snapshot },
    );
    expect(healthy.unreadSources).toEqual([]);
    // Issue 337: a search that names no organization lists every unread source,
    // never-read ones included, so an agent can't read zero as no openings.
    const everyUnread = [
      {
        organization: "M&T Bank",
        status: "failed",
        lastSuccessfulAt: "2026-08-18T12:00:00.000Z",
        reason: "bot challenge",
      },
      {
        organization: "Moog",
        status: "failed",
        lastSuccessfulAt: null,
        reason: "bot challenge",
      },
    ];
    const unfiltered = await searchPublishedJobs(query(), {
      ...FIXTURE,
      snapshot,
    });
    expect(unfiltered.unreadSources).toEqual(everyUnread);
    const unnamed = await searchPublishedJobs(query({ search: "machinist" }), {
      ...FIXTURE,
      snapshot,
    });
    expect(unnamed.unreadSources).toEqual(everyUnread);

    expect(unreadEmployerSource("m-and-t-bank", { snapshot })).toMatchObject({
      organization: "M&T Bank",
      lastSuccessfulAt: "2026-08-18T12:00:00.000Z",
    });
    expect(unreadEmployerSource("fixture-source", { snapshot })).toBeNull();
  });

  it("uses the cursor to continue without repeating the previous page", async () => {
    const first = await searchPublishedJobs(query({ limit: 2 }), FIXTURE);
    const second = await searchPublishedJobs(
      query({ cursor: first.pagination.nextCursor, limit: 2 }),
      FIXTURE,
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
    ["text naming a skill the posting asks for", { search: "python" }, 1],
    [
      "text naming the classified occupation",
      { search: "market research analyst" },
      1,
    ],
    ["location", { location: "buffalo" }, 1],
    [
      "employer or job board",
      { employer: "fixture employer" },
      FIXTURE_SNAPSHOT.jobs.length,
    ],
    ["employer or job board with no postings", { employer: "43north" }, 0],
    ["sector", { sector: "healthcare" }, 1],
    ["work mode", { workMode: "hybrid" }, 1],
    ["source tier", { sourceTier: "official-public" }, 1],
    ["compensation period", { compensationPeriod: "year" }, 1],
    ["minimum disclosed pay", { minPay: 85_000 }, 0],
    ["disclosed pay at the minimum", { minPay: 80_000 }, 1],
    ["disclosed pay", { payDisclosed: true }, 1],
    ["annual pay floor", { minAnnualPay: 80_000 }, 1],
    ["annual pay floor above every posting", { minAnnualPay: 80_001 }, 0],
    ["no degree required (classified)", { noDegreeRequired: true }, 1],
    ["classified seniority", { seniority: "entry" }, 1],
    ["skill tag", { skill: "Python" }, 1],
    [
      "first seen after a time, whatever the posting date",
      { newSince: new Date("2026-08-21T00:00:00.000Z") },
      2,
    ],
    [
      "first seen after the snapshot a previous search read",
      { newSince: new Date(FIXTURE_SNAPSHOT.generatedAt) },
      0,
    ],
  ] as const)(
    "filters by %s using the published corpus",
    async (_label, filters, expected) => {
      const result = await searchPublishedJobs(query(filters), FIXTURE);

      expect(result.pagination.totalMatching).toBe(expected);
      expect(result.coverage.matchingPostingCount).toBe(expected);
    },
  );

  it("tallies employers across every matching posting, not just the page", async () => {
    const result = await searchPublishedJobs(query({ limit: 1 }), FIXTURE);
    const total = result.pagination.totalMatching;

    expect(result.jobs).toHaveLength(1);
    expect(
      result.employers.reduce((sum, { openings }) => sum + openings, 0),
    ).toBe(total);
    expect(result.employers[0]).toMatchObject({
      url: expect.stringMatching(
        /^https:\/\/buffaloprojects\.com\/jobs\/employer\//u,
      ),
    });
    const counts = result.employers.map(({ openings }) => openings);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });

  it("lists the openings most recently added to Buffalo Projects first", async () => {
    const result = await searchPublishedJobs(query({ limit: 50 }), FIXTURE);

    expect(
      result.jobs.slice(0, 3).map((job) => [job.externalId, job.firstSeenAt]),
    ).toEqual([
      ["new-since", FIXTURE_SNAPSHOT.generatedAt],
      ["undated", UNDATED_SEEN_AT],
      // Openings indexed together follow their posting dates.
      ["location", INDEXED_AT],
    ]);
  });

  it("orders by accepted builder fit and pages through that order", async () => {
    const first = await searchPublishedJobs(
      query({ sort: "builder-fit", limit: 1 }),
      FIXTURE,
    );
    const second = await searchPublishedJobs(
      query({
        sort: "builder-fit",
        limit: 1,
        cursor: first.pagination.nextCursor,
      }),
      FIXTURE,
    );
    const everything = await searchPublishedJobs(
      query({ sort: "builder-fit", limit: 50 }),
      FIXTURE,
    );

    expect(first.jobs[0]?.externalId).toBe("builder");
    expect(second.jobs[0]?.externalId).toBe("classified");
    // Unknown fit keeps the newest-first order after every rated opening.
    expect(everything.jobs[2]?.externalId).toBe("new-since");
    expect(everything.jobs).toHaveLength(FIXTURE_SNAPSHOT.jobs.length);
  });

  it("says whether each attribute is from the posting or classified", async () => {
    const result = await searchPublishedJobs(query({ limit: 50 }), FIXTURE);
    const byId = new Map(result.jobs.map((job) => [job.externalId, job]));

    expect(byId.get("python")?.attributes.degree).toBeNull();
    expect(byId.get("classified")?.attributes).toEqual({
      workMode: null,
      degree: { value: "not_required", basis: "classified", confidence: 0.96 },
      seniority: { value: "entry", basis: "classified", confidence: 0.94 },
      builderFit: 0.67,
    });
  });

  it.each(["", "not-a-cursor", "eyJ0aWUiOjF9"])(
    "rejects an invalid cursor (%s)",
    async (cursor) => {
      await expect(
        searchPublishedJobs(query({ cursor }), FIXTURE),
      ).rejects.toBeInstanceOf(InvalidCursorError);
    },
  );

  it("withholds unattributed pay numbers and rounds annual pay to cents", () => {
    const seed = seedPosting();
    const project = (compensation: NonNullable<PublishedJob["compensation"]>) =>
      toPublicJob({ ...seed, compensation }, seed.checkedAt).compensation;
    // A record written before normalize enforced attribution.
    expect(
      project({
        original: null,
        currency: "USD",
        min: 160_000,
        max: 205_000,
        period: "year",
        provenance: "unknown",
        annualMin: 160_000,
        annualMax: 205_000,
        annualization: "not_available",
      }),
    ).toMatchObject({
      min: null,
      max: null,
      provenance: "unknown",
      annualMin: null,
      annualMax: null,
    });
    expect(
      project({
        original: "$18.92/hour",
        currency: "USD",
        min: 18.92,
        max: 18.92,
        period: "hour",
        provenance: "disclosed",
        annualMin: 39353.600000000006,
        annualMax: 39353.600000000006,
        annualization: "estimated",
      }),
    ).toMatchObject({ min: 18.92, annualMin: 39353.6, annualMax: 39353.6 });
  });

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
      "2026-08-20T00:00:00.000Z",
    );

    expect(projected).toMatchObject({
      checkedAt: seed.checkedAt,
      firstSeenAt: "2026-08-20T00:00:00.000Z",
      url: null,
      sourceUrl: null,
      location: { display: "Buffalo, NY, US" },
      compensation: { min: 25, period: "hour" },
      image: { sourceUrl: null, reviewState: "reviewed" },
      source: { sourceUrl: null, careersUrl: "https://example.com/careers" },
    });
  });

  it("fills compensation from the description's stated pay when the hiring system has none", () => {
    const quote = "Salary Range Transparency: Buffalo, NY $25.00–$32.00 Hourly";
    const projected = toPublicJob(
      fixturePosting(
        "description-pay",
        {},
        {
          pay: {
            value: { min: 25, max: 32, period: "hour", currency: "USD" },
            quote,
            origin: "description",
          },
        },
      ),
      "2026-08-20T00:00:00.000Z",
    );

    expect(projected.compensation).toMatchObject({
      min: 25,
      max: 32,
      period: "hour",
      currency: "USD",
      provenance: "disclosed",
      annualMin: 52_000,
      annualMax: 66_560,
      annualization: "estimated",
    });
  });

  it("keeps the hiring system's pay over the description's", () => {
    const projected = toPublicJob(
      fixturePosting(
        "field-pay",
        {
          compensation: {
            min: 80_000,
            max: 90_000,
            period: "year",
            currency: "USD",
            provenance: "disclosed",
          },
        },
        {
          pay: {
            value: { min: 1, max: 2, period: "hour", currency: "USD" },
            quote: "$1–$2",
            origin: "description",
          },
        },
      ),
      "2026-08-20T00:00:00.000Z",
    );

    expect(projected.compensation).toMatchObject({ min: 80_000, max: 90_000 });
  });
});
