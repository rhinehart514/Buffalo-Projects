import { descriptionMarkdown } from "@/jobs/description";
import { publishedJob } from "@/jobs/facts";
import { normalizeJobPosting } from "@/jobs/normalize";
import type { RawJobPosting, RawJobSource } from "@/jobs/types";
import { describe, expect, it } from "vitest";

import { searchJobs } from "./jobSearchService";
import { parseJobsQuery, searchRestJobs } from "./restSearch";
import { buildCoverage } from "./refresh";
import type { PublishedJob } from "./schema";

const READ_AT = "2026-08-10T12:00:00.000Z";

const BASE_SOURCE: RawJobSource = {
  sourceId: "test-source",
  organization: "Test Employer",
  sourceUrl: "https://example.com/careers",
  sourceTier: "canonical-employer",
  sector: "manufacturing",
  geography: "Buffalo, NY",
  platform: "Test ATS",
  verifiedAt: "2026-08-10",
};

function makePosting(
  overrides: Partial<RawJobPosting> & { source?: RawJobSource } = {},
) {
  const { source: sourceOverride, ...rest } = overrides;
  const posting = normalizeJobPosting({
    source: {
      ...BASE_SOURCE,
      ...(sourceOverride ?? {}),
    },
    sourceId: "test-source",
    externalId: "req-1",
    title: "Production Technician",
    employer: "Test Employer",
    url: "https://example.com/jobs/req-1",
    applicationUrl: "https://example.com/jobs/req-1?apply=1",
    location: "Buffalo, NY",
    opportunityKind: "job",
    sector: "manufacturing",
    sourceTier: "canonical-employer",
    workMode: "onsite",
    freshness: "current",
    postedAt: "2026-08-09T12:00:00.000Z",
    image: {
      url: "https://example.com/logo.svg",
      sourceUrl: "https://example.com/careers",
      provenance: "official_careers_page",
      reviewState: "reviewed",
    },
    ...rest,
  });
  return publishedJob(
    posting,
    READ_AT,
    "checked-at-source",
    descriptionMarkdown,
  );
}

let supply: PublishedJob[] = [];

function setSupply(postings: PublishedJob[]) {
  supply = postings;
}

function search(query = "") {
  const parsed = parseJobsQuery(new URLSearchParams(query));
  const sourceRuns = [...new Set(supply.map((job) => job.sourceId))].map(
    (sourceId) => ({
      sourceId,
      organization: "Fixture source",
      collector: "fixture",
      status: "healthy" as const,
      attemptedAt: READ_AT,
      lastSuccessfulAt: READ_AT,
      observed: supply.filter((job) => job.sourceId === sourceId).length,
      published: supply.filter((job) => job.sourceId === sourceId).length,
      previous: 0,
      reason: null,
    }),
  );
  return searchJobs(
    {
      ...parsed,
      cursor: null,
      location: null,
      compensationPeriod: null,
      minAnnualPay: null,
    },
    {
      now: new Date(READ_AT),
      transport: "rest",
      snapshot: {
        schemaVersion: 3,
        generatedAt: READ_AT,
        jobs: supply,
        sourceRuns,
        coverage: buildCoverage(supply, sourceRuns),
      },
    },
  );
}

describe("REST Jobs search through published admission", () => {
  it("filters publishable active postings and preserves attribution, pay, and apply URLs", () => {
    const matching = makePosting({
      title: "Buffalo Electrician",
      externalId: "electrician-1",
      source: {
        sourceId: "official-trades",
        organization: "Official Trades Employer",
        sourceTier: "official-program",
        sector: "construction_trades",
        sourceUrl: "https://official.example/careers",
        verifiedAt: "2026-08-09",
      },
      sourceId: "official-trades",
      sector: "construction_trades",
      sourceTier: "official-program",
      workMode: "onsite",
      location: "Buffalo, NY",
      pay: {
        original: "$32-$40/hour",
        min: 32,
        max: 40,
        period: "hour",
        currency: "USD",
        provenance: "disclosed",
      },
      applicationUrl:
        "https://official.example/apply/electrician-1?source=careers",
      postedAt: "2026-08-09T10:00:00.000Z",
      image: {
        url: "https://official.example/approved-mark.svg",
        sourceUrl: "https://official.example/careers",
        provenance: "official_careers_page",
        reviewState: "reviewed",
      },
    });
    const wrongSector = makePosting({
      title: "Buffalo Electrician Helper",
      externalId: "electrician-2",
      sector: "manufacturing",
      sourceTier: "canonical-employer",
    });
    const unknownPay = makePosting({
      title: "Buffalo Electrician Apprentice",
      externalId: "electrician-3",
      sourceTier: "official-program",
      sector: "construction_trades",
      pay: null,
    });
    setSupply([matching, wrongSector, unknownPay]);

    const body = search(
      "?q=electrician&sector=construction_trades&workMode=onsite&sourceTier=official-program&minPay=30&newSince=2026-08-01&limit=10",
    );

    expect(body.jobs).toHaveLength(1);
    expect(body.jobs[0]).toMatchObject({
      sourceId: "official-trades",
      title: "Buffalo Electrician",
      sourceTier: "official-program",
      applicationUrl:
        "https://official.example/apply/electrician-1?source=careers",
      checkedAt: READ_AT,
      freshness: "current",
      compensation: {
        min: 32,
        max: 40,
        provenance: "disclosed",
      },
      source: {
        sourceId: "official-trades",
        sourceUrl: "https://official.example/careers",
        organization: "Official Trades Employer",
      },
      image: {
        url: "https://official.example/approved-mark.svg",
        reviewState: "reviewed",
      },
    });
    expect(body.jobs[0].location).not.toHaveProperty("address");
    expect(body.jobs[0].location).not.toHaveProperty("postalCode");
    expect(body.coverage).toMatchObject({
      checkedAt: READ_AT,
      activePostingCount: 3,
      matchingPostingCount: 1,
      returnedPostingCount: 1,
      evidenceStatus: "current",
    });
  });

  it("filters by employer or the board that listed it, as MCP does", () => {
    const own = makePosting({
      externalId: "mt-1",
      employer: "M&T Bank",
    });
    const listedBy = makePosting({
      externalId: "board-1",
      employer: "Portfolio Co",
      source: { sourceId: "board", organization: "M&T Bank" },
      sourceId: "board",
    });
    const other = makePosting({
      externalId: "other-1",
      employer: "Rich Products",
    });
    setSupply([own, listedBy, other]);

    const ids = (query: string) =>
      search(query)
        .jobs.map((job) => job.externalId)
        .sort();
    expect(ids("?employer=M%26T%20Bank")).toEqual(["board-1", "mt-1"]);
    expect(ids("?employer=rich%20products")).toEqual(["other-1"]);
    expect(ids("?employer=Nobody%20Here")).toEqual([]);
    expect(ids("?employer=%20")).toHaveLength(3);
    expect(() =>
      parseJobsQuery(new URLSearchParams({ employer: "x".repeat(101) })),
    ).toThrow("employer must be 100 characters or fewer");
    expect(() =>
      parseJobsQuery(new URLSearchParams("employer=a&employer=b")),
    ).toThrow("employer must be supplied at most once");
  });

  it("reads postings by ID, repeated or comma-separated, without paging", () => {
    const postings = ["a", "b", "c"].map((externalId) =>
      makePosting({ externalId, title: `Opening ${externalId}` }),
    );
    setSupply(postings);
    const [a, , c] = postings.map((posting) => posting.id ?? "");

    expect(
      search(`?id=${a}&id=${c}`)
        .jobs.map((job) => job.id)
        .sort(),
    ).toEqual([a, c].sort());
    expect(search(`?ids=${a},missing`).jobs.map((job) => job.id)).toEqual([a]);
    expect(() =>
      search(`?id=${Array.from({ length: 51 }, (_, i) => `x${i}`).join(",")}`),
    ).toThrow("id accepts at most 50 postings");
  });

  it("excludes expired and stale postings even when the supply result contains them", () => {
    const expired = makePosting({
      externalId: "expired",
      title: "Expired Opening",
      deadline: "2026-08-09",
    });
    const stale = makePosting({
      externalId: "stale",
      title: "Stale Opening",
      freshness: "stale",
    });
    const current = makePosting({
      externalId: "current",
      title: "Current Opening",
      deadline: "2026-08-11",
    });
    setSupply([expired, stale, current]);

    const body = search();

    expect(body.jobs.map((job: { title: string }) => job.title)).toEqual([
      "Current Opening",
    ]);
  });

  it("does not expose rejected image references and keeps unknown values explicit", () => {
    const rejected = makePosting({
      externalId: "rejected-image",
      image: {
        url: "https://example.com/rejected.svg",
        sourceUrl: "https://example.com/careers",
        provenance: "third_party",
        reviewState: "rejected",
      },
      pay: null,
      workMode: null,
      location: {
        address: "123 Main St",
        city: "Buffalo",
        region: "NY",
        postalCode: "14201",
      },
    });
    setSupply([rejected]);

    const body = search();

    expect(body.jobs).toHaveLength(1);
    expect(body.jobs[0].image).toBeNull();
    expect(JSON.stringify(body.jobs[0])).not.toContain("rejected.svg");
    expect(JSON.stringify(body.jobs[0])).not.toContain("123 Main St");
    expect(JSON.stringify(body.jobs[0])).not.toContain("14201");
    expect(body.jobs[0].compensation).toMatchObject({
      min: null,
      max: null,
      provenance: "unknown",
      period: "unknown",
    });
    expect(body.jobs[0].workMode).toBe("unknown");
  });

  it("filters by facts read from the posting", () => {
    const plain = makePosting({ externalId: "plain" });
    const described = makePosting({
      externalId: "described",
      title: "Warehouse Associate",
      url: "https://example.com/jobs/described",
      applicationUrl: "https://example.com/jobs/described?apply=1",
    });
    setSupply([
      plain,
      {
        ...described,
        facts: {
          ...described.facts,
          pay: {
            value: { min: 19, max: 21, period: "hour", currency: "USD" },
            quote: "$19-$21 per hour",
            origin: "description",
          },
          deadline: {
            value: "2026-10-15",
            quote: "Apply by October 15, 2026",
            origin: "description",
          },
          skills: [
            {
              value: "forklift",
              requirement: "required",
              quote: "forklift certification required",
            },
          ],
        },
      },
    ]);

    for (const query of ["?payDisclosed=1", "?skill=Forklift", "?minPay=19"]) {
      const body = search(query);
      expect(
        body.jobs.map((job: { title: string }) => job.title),
        query,
      ).toEqual(["Warehouse Associate"]);
    }
    const body = search("?skill=forklift");
    expect(body.jobs[0].facts).toMatchObject({
      deadline: { value: "2026-10-15", origin: "description" },
      skills: [{ value: "forklift", requirement: "required" }],
    });
    expect(body.jobs[0].deadline).toBe("2026-10-15");
  });

  it("filters by the license, shift and entry level the posting states", () => {
    const plain = makePosting({ externalId: "plain" });
    const nurse = makePosting({
      externalId: "nurse",
      title: "Registered Nurse - Nights",
      url: "https://example.com/jobs/nurse",
      applicationUrl: "https://example.com/jobs/nurse?apply=1",
      description:
        "<p><strong>Requirements</strong></p><ul><li>Current New York State RN license required</li></ul><p>No prior experience required; new graduates welcome.</p>",
    });
    setSupply([plain, nurse]);
    for (const query of ["?license=rn", "?shift=night", "?entryLevel=true"]) {
      expect(
        search(query).jobs.map((job: { title: string }) => job.title),
        query,
      ).toEqual(["Registered Nurse - Nights"]);
    }
    expect(search("?license=cdl").jobs).toEqual([]);
    expect(search("?license=rn").jobs[0].facts).toMatchObject({
      licenses: [
        {
          value: "rn",
          quote: "Current New York State RN license required",
          origin: "description",
        },
      ],
      shifts: [{ value: "night", origin: "description" }],
    });
    expect(() => search("?shift=sometimes")).toThrow(/shift must be one of/);
  });
});

describe("REST coverage block", () => {
  it("states regional coverage with its method, limits and sources", () => {
    const { coverage } = searchRestJobs(
      parseJobsQuery(new URLSearchParams("limit=1")),
      new Date(),
    );
    expect(coverage.regional.employers.filed).toBeGreaterThan(0);
    expect(coverage.regional.employers.read).toBeLessThanOrEqual(
      coverage.regional.employers.filed,
    );
    expect(coverage.regional.summary).toMatch(
      /^We read [\d,]+ of the [\d,]+ Western New York employers that filed a \d{4} Form 5500/u,
    );
    expect(coverage.regional.method.length).toBeGreaterThan(0);
    expect(coverage.regional.limits.length).toBeGreaterThan(0);
    expect(coverage.regional.sources).toHaveLength(3);
  });
});

describe("REST Jobs pay is only ever the employer's stated pay", () => {
  it("leaves an estimate out of min and max and keeps its words", () => {
    setSupply([
      makePosting({
        externalId: "estimated",
        pay: {
          original: "Anticipated range $30-$40/hour",
          min: 30,
          max: 40,
          period: "hour",
          currency: "USD",
          provenance: "estimated",
        },
      }),
    ]);
    expect(search().jobs[0].compensation).toMatchObject({
      original: "Anticipated range $30-$40/hour",
      min: null,
      max: null,
      annualMin: null,
      annualMax: null,
      provenance: "estimated",
    });
  });

  it("never fills min and max from a commission quote", () => {
    const posting = makePosting({ externalId: "commission", pay: null });
    setSupply([
      {
        ...posting,
        facts: {
          ...posting.facts,
          pay: {
            value: { min: 2_003, max: 2_003, period: "month", currency: "USD" },
            quote: "Average monthly commission: $2,003",
            origin: "description",
          },
        },
      },
    ]);
    expect(search().jobs[0].compensation).toMatchObject({
      min: null,
      max: null,
    });
  });
});
