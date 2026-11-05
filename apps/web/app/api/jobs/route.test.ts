import type * as JobReads from "@/jobs/read";

import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockGetPublicJobs, mockIsPostingActiveAtRead } = vi.hoisted(() => ({
  mockGetPublicJobs: vi.fn(),
  mockIsPostingActiveAtRead: vi.fn(),
}));

vi.mock("@/jobs/activeEvidence", () => ({
  isPostingActiveAtRead: mockIsPostingActiveAtRead,
  isJobEvidenceCurrent: () => true,
}));

vi.mock("@/jobs/read", async (importOriginal) => {
  const original = await importOriginal<typeof JobReads>();
  const { isPublishableActive } = await import("@/jobs/searchHelpers");
  return {
    ...original,
    readSearchJobs: (now: Date) =>
      mockGetPublicJobs(now).filter(
        (job: Parameters<typeof isPublishableActive>[0]) =>
          isPublishableActive(job, now),
      ),
    getPublicJobsEvidenceStatus: () => ({
      checkedAt: "2026-08-10T12:00:00.000Z",
      status: "current",
      currentPostingCount: 7,
      expiredPostingCount: 0,
      healthySourceCount: 1,
      staleSourceCount: 0,
    }),
  };
});

vi.mock("@/jobs/publishedSnapshot", () => ({
  PUBLISHED_JOBS_SNAPSHOT: {
    generatedAt: "2026-08-10T12:00:00.000Z",
    coverage: {
      activePostingCount: 7,
      sourceReportedPostingCount: 4,
      checkedPostingCount: 1,
      retainedPostingCount: 2,
      sourceCount: 3,
      healthySourceCount: 1,
      staleSourceCount: 0,
      evidenceStatus: "current",
      expiredPostingCount: 0,
      retainedSourceCount: 2,
      failedSourceCount: 0,
    },
    jobs: [],
    sourceRuns: [],
  },
}));

import { publishedJob } from "@/jobs/facts";
import { normalizeJobPosting } from "@/jobs/normalize";
import type { RawJobPosting, RawJobSource } from "@/jobs/types";
import { GET } from "./route";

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
  return publishedJob(posting, READ_AT, "checked-at-source");
}

function setSupply(postings: ReturnType<typeof makePosting>[]) {
  mockGetPublicJobs.mockReturnValue(postings);
}

function setActiveGate() {
  mockIsPostingActiveAtRead.mockImplementation(
    (posting: ReturnType<typeof makePosting>, now: Date) => {
      if (posting.freshness === "stale" || posting.freshness === "expired") {
        return false;
      }
      if (!posting.deadline) {
        return true;
      }
      const deadline = new Date(posting.deadline);
      return (
        !Number.isNaN(deadline.getTime()) && deadline.getTime() >= now.getTime()
      );
    },
  );
}

function request(query = "") {
  return new Request(`https://buffalo.example/api/jobs${query}`);
}

async function json(response: Response) {
  return await response.json();
}

beforeEach(() => {
  vi.clearAllMocks();
  setActiveGate();
  setSupply([makePosting()]);
});

describe("GET /api/jobs", () => {
  it("filters publishable active postings and preserves attribution, pay, and apply URLs", async () => {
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

    const response = await GET(
      request(
        "?q=electrician&sector=construction_trades&workMode=onsite&sourceTier=official-program&minPay=30&newSince=2026-08-01&limit=10",
      ),
    );
    const body = await json(response);

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=30, s-maxage=60, must-revalidate",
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
      dataSource: "published-snapshot",
      snapshotGeneratedAt: READ_AT,
      sourceCount: 3,
      healthySourceCount: 1,
      retainedSourceCount: 2,
      sourceReportedPostingCount: 4,
      checkedPostingCount: 1,
      retainedPostingCount: 2,
      snapshotPostingCount: 7,
      cacheReadStatus: "not-applicable",
      quarantinedSourceCount: 0,
      seedPostingCount: 0,
      activePostingCount: 3,
      matchingPostingCount: 1,
      returnedPostingCount: 1,
      quality: {
        postings: 0,
        stated: {
          pay: null,
          workMode: null,
          employmentType: null,
          postedDate: null,
        },
        sourcesNotYetAudited: 0,
        scorecard: "https://buffaloprojects.com/api/jobs/sources",
      },
    });
    expect(mockGetPublicJobs).toHaveBeenCalledWith(expect.any(Date));
  });

  it("excludes expired and stale postings even when the supply result contains them", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(READ_AT);
    try {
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

      const body = await json(await GET(request()));

      expect(body.jobs.map((job: { title: string }) => job.title)).toEqual([
        "Current Opening",
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("filters by when Buffalo Projects first published an opening", async () => {
    // Neither fixture is in the committed ledger, so both read as first seen
    // in the snapshot the route serves.
    setSupply([
      makePosting({
        externalId: "req-late",
        postedAt: "2026-06-01T12:00:00.000Z",
      }),
      makePosting({ externalId: "req-undated", postedAt: null }),
    ]);
    const firstSeen = async (query: string) =>
      (await json(await GET(request(query)))).jobs.map(
        (job: { externalId: string; firstSeenAt: string }) => [
          job.externalId,
          job.firstSeenAt,
        ],
      );

    // New to Buffalo Projects, whatever the posting date says or omits.
    expect(await firstSeen("?newSince=2026-08-01")).toEqual([
      ["req-late", READ_AT],
      ["req-undated", READ_AT],
    ]);
    // The snapshot a previous response read (coverage.checkedAt) is exclusive.
    expect(await firstSeen(`?newSince=${READ_AT}`)).toEqual([]);
  });

  it("caps limits and provides a stable cursor for the next page", async () => {
    const postings = Array.from({ length: 55 }, (_, index) =>
      makePosting({
        externalId: `req-${index}`,
        title: `Opening ${index}`,
        postedAt: new Date(
          Date.UTC(2026, 0, 1 + index, 12, 0, 0),
        ).toISOString(),
      }),
    );
    setSupply(postings);

    const firstBody = await json(await GET(request("?limit=999")));
    expect(firstBody.jobs).toHaveLength(50);
    expect(firstBody.pagination.limit).toBe(50);
    expect(firstBody.pagination.hasMore).toBe(true);
    expect(typeof firstBody.pagination.nextCursor).toBe("string");

    const nextBody = await json(
      await GET(
        request(
          `?limit=50&cursor=${encodeURIComponent(firstBody.pagination.nextCursor)}`,
        ),
      ),
    );
    expect(nextBody.jobs).toHaveLength(5);
    expect(nextBody.jobs.map((job: { id: string }) => job.id)).not.toEqual(
      expect.arrayContaining(
        firstBody.jobs.map((job: { id: string }) => job.id),
      ),
    );
    expect(nextBody.pagination.hasMore).toBe(false);
    expect(nextBody.pagination.nextCursor).toBeNull();
  });

  it("does not expose rejected image references and keeps unknown values explicit", async () => {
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

    const body = await json(await GET(request()));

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

  it("validates filters, cursors, and search bounds", async () => {
    for (const query of [
      "?limit=0",
      "?minPay=-1",
      "?sector=not-a-sector",
      `?q=${"x".repeat(121)}`,
      "?cursor=not-a-cursor",
      "?noDegreeRequired=maybe",
      `?skill=${"x".repeat(41)}`,
      "?sort=relevance",
      "?seniority=wizard",
    ]) {
      const response = await GET(request(query));
      expect(response.status, query).toBe(400);
    }
    expect(mockGetPublicJobs).not.toHaveBeenCalled();
  });

  it("filters by facts read from the posting", async () => {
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
      const body = await json(await GET(request(query)));
      expect(
        body.jobs.map((job: { title: string }) => job.title),
        query,
      ).toEqual(["Warehouse Associate"]);
    }
    const body = await json(await GET(request("?skill=forklift")));
    expect(body.jobs[0].facts).toMatchObject({
      deadline: { value: "2026-10-15", origin: "description" },
      skills: [{ value: "forklift", requirement: "required" }],
    });
    expect(body.jobs[0].deadline).toBe("2026-10-15");
  });

  it("filters on classifications, labels their basis, and sorts by builder fit", async () => {
    const plain = makePosting({ externalId: "plain", title: "Plant Clerk" });
    const builder = makePosting({
      externalId: "builder",
      title: "Founding Engineer",
      url: "https://example.com/jobs/builder",
      applicationUrl: "https://example.com/jobs/builder?apply=1",
      postedAt: "2026-08-01T12:00:00.000Z",
    });
    setSupply([
      {
        ...plain,
        classified: {
          degree: { value: "unstated", confidence: 0.6 },
          workMode: null,
          seniority: { value: "entry", confidence: 0.5 },
          builderFit: { value: 0, confidence: 0.9 },
        },
      },
      {
        ...builder,
        classified: {
          degree: { value: "not_required", confidence: 0.93 },
          workMode: null,
          seniority: { value: "senior", confidence: 0.97 },
          builderFit: { value: 1, confidence: 0.95 },
        },
      },
    ]);

    const newest = await json(await GET(request()));
    expect(newest.jobs.map((job: { title: string }) => job.title)).toEqual([
      "Plant Clerk",
      "Founding Engineer",
    ]);
    const ranked = await json(await GET(request("?sort=builder-fit")));
    expect(ranked.jobs.map((job: { title: string }) => job.title)).toEqual([
      "Founding Engineer",
      "Plant Clerk",
    ]);

    // The gated-out "entry" never satisfies a filter.
    for (const query of ["?seniority=senior", "?noDegreeRequired=true"]) {
      const body = await json(await GET(request(query)));
      expect(
        body.jobs.map((job: { title: string }) => job.title),
        query,
      ).toEqual(["Founding Engineer"]);
    }
    const body = await json(await GET(request("?seniority=senior")));
    expect(body.jobs[0].attributes).toEqual({
      workMode: { value: "onsite", basis: "posting", confidence: null },
      degree: { value: "not_required", basis: "classified", confidence: 0.93 },
      seniority: { value: "senior", basis: "classified", confidence: 0.97 },
      builderFit: 1,
    });
  });
});
