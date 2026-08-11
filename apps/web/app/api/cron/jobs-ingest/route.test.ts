import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  authorizedMock,
  collectorMock,
  getCollectorMock,
  normalizeJobPostingMock,
  writeJobPostingCacheMock,
  sourceList,
} = vi.hoisted(() => ({
  authorizedMock: vi.fn(() => true),
  collectorMock: vi.fn(),
  getCollectorMock: vi.fn(),
  normalizeJobPostingMock: vi.fn(),
  writeJobPostingCacheMock: vi.fn(),
  sourceList: [] as Array<Record<string, unknown>>,
}));

vi.mock("@/lib/cronAuth", () => ({
  isAuthorizedCron: authorizedMock,
}));

vi.mock("@/jobs/collectorConfigs", () => ({
  SUPPORTED_COLLECTOR_CONFIGS: sourceList,
}));

vi.mock("@/jobs/collectors", () => ({
  getCollector: getCollectorMock,
}));

vi.mock("@/jobs/normalize", () => ({
  normalizeJobPosting: normalizeJobPostingMock,
}));

vi.mock("@/services/jobSupplyService", () => ({
  writeJobPostingCache: writeJobPostingCacheMock,
}));

import { GET, POST, maxDuration } from "./route";

function source(id: string): Record<string, unknown> {
  return {
    adapter: "jsonld",
    canonicalSourceId: id,
    sourceId: id,
    source: {
      sourceId: id,
      organization: id,
      sourceUrl: `https://example.test/${id}`,
      sourceTier: "canonical-employer",
      sector: "technology",
      geography: "Buffalo, NY",
      platform: "JSON-LD JobPosting",
      verifiedAt: "2026-08-10",
    },
    id,
    organization: id,
    sourceUrl: `https://example.test/${id}`,
    sourceTier: "canonical-employer",
    sector: "technology",
    geography: "Buffalo, NY",
    platform: "JSON-LD JobPosting",
    opportunityKind: "job",
    url: `https://example.test/${id}/jobs/one`,
    freshness: "current",
    pagination: { type: "embedded-array", parameters: [] },
  };
}

function posting(
  id: string,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    sourceId: id,
    externalId: `${id}-one`,
    title: "Example role",
    employer: id,
    url: `https://example.test/${id}/jobs/one`,
    applicationUrl: `https://example.test/${id}/jobs/one`,
    location: "Buffalo, NY",
    ...overrides,
  };
}

function request(method = "POST"): Request {
  return new Request("http://localhost/api/cron/jobs-ingest", { method });
}

describe("jobs ingest cron", () => {
  it("keeps platform duration above the bounded ingest budget", () => {
    expect(maxDuration).toBe(60);
  });

  beforeEach(() => {
    vi.clearAllMocks();
    sourceList.splice(0, sourceList.length, source("source-one"));
    authorizedMock.mockReturnValue(true);
    getCollectorMock.mockReturnValue(collectorMock);
    collectorMock.mockResolvedValue([posting("source-one")]);
    normalizeJobPostingMock.mockImplementation(
      (raw: Record<string, unknown>) => ({
        ...raw,
        id: `${String(raw.sourceId)}:${String(raw.externalId)}`,
        sourceId: raw.sourceId,
        externalId: raw.externalId,
        title: raw.title,
        applicationUrl: raw.applicationUrl ?? raw.url,
        freshness: raw.freshness ?? "current",
        deadline: raw.deadline ?? null,
      }),
    );
    writeJobPostingCacheMock.mockResolvedValue(undefined);
  });

  it("rejects unauthorized requests before touching collectors or cache", async () => {
    authorizedMock.mockReturnValue(false);

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body).toEqual({ error: "Unauthorized" });
    expect(collectorMock).not.toHaveBeenCalled();
    expect(writeJobPostingCacheMock).not.toHaveBeenCalled();
  });

  it("isolates a failed source and still writes the healthy source", async () => {
    sourceList.splice(
      0,
      sourceList.length,
      source("healthy"),
      source("broken"),
    );
    collectorMock.mockImplementation(async (config: { sourceId?: string }) => {
      if (config.sourceId === "broken") {
        throw new Error("upstream unavailable");
      }
      return [posting("healthy")];
    });

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.summary).toMatchObject({
      plannedSources: 2,
      attemptedSources: 2,
      writtenSources: 1,
      failedSources: 1,
      quarantinedSources: 0,
      jobsWritten: 1,
    });
    expect(writeJobPostingCacheMock).toHaveBeenCalledTimes(1);
    expect(body.sources).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ sourceId: "broken", status: "failed" }),
        expect.objectContaining({ sourceId: "healthy", status: "written" }),
      ]),
    );
  });

  it("quarantines an empty scan without overwriting the cache", async () => {
    collectorMock.mockResolvedValue([]);

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.summary).toMatchObject({
      plannedSources: 1,
      quarantinedSources: 1,
      writtenSources: 0,
      jobsWritten: 0,
    });
    expect(body.sources[0]).toMatchObject({
      sourceId: "source-one",
      status: "quarantined",
      reason: "empty-scan",
    });
    expect(writeJobPostingCacheMock).not.toHaveBeenCalled();
  });

  it("writes normalized active postings and supports the Vercel GET trigger", async () => {
    const response = await GET(request("GET"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.summary).toMatchObject({
      plannedSources: 1,
      writtenSources: 1,
      jobsObserved: 1,
      jobsNormalized: 1,
      jobsWritten: 1,
      activeEvidenceSources: 1,
    });
    expect(normalizeJobPostingMock).toHaveBeenCalledTimes(1);
    expect(writeJobPostingCacheMock).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceId: "source-one",
        status: "healthy",
        postings: [expect.objectContaining({ externalId: "source-one-one" })],
        scan: expect.objectContaining({
          deterministicNormalization: true,
          activeEvidence: true,
        }),
      }),
    );
  });

  it("withholds unknown freshness and invalid deadlines", async () => {
    collectorMock.mockResolvedValue([
      posting("source-one", { freshness: "unknown" }),
    ]);

    const unknownFreshnessResponse = await POST(request());
    const unknownFreshnessBody = await unknownFreshnessResponse.json();

    expect(unknownFreshnessBody.sources[0]).toMatchObject({
      status: "quarantined",
      reason: "active-evidence-missing",
    });
    expect(writeJobPostingCacheMock).not.toHaveBeenCalled();

    collectorMock.mockResolvedValue([
      posting("source-one", { deadline: "not-a-real-date" }),
    ]);
    const invalidDeadlineResponse = await POST(request());
    const invalidDeadlineBody = await invalidDeadlineResponse.json();

    expect(invalidDeadlineBody.sources[0]).toMatchObject({
      status: "quarantined",
      reason: "active-evidence-missing",
    });
    expect(writeJobPostingCacheMock).not.toHaveBeenCalled();
  });

  it("keeps a date-only deadline active through its deadline date", async () => {
    vi.useFakeTimers();
    vi.setSystemTime("2026-08-10T12:00:00.000Z");
    try {
      collectorMock.mockResolvedValue([
        posting("source-one", { deadline: "2026-08-10" }),
      ]);

      const response = await POST(request());
      const body = await response.json();

      expect(body.summary.writtenSources).toBe(1);
      expect(writeJobPostingCacheMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("quarantines partial scans without explicit list-level active evidence", async () => {
    collectorMock.mockResolvedValue({
      jobs: [posting("source-one")],
      partial: true,
      detailFailures: 1,
      status: 206,
      pagesFetched: 2,
    });

    const response = await POST(request());
    const body = await response.json();

    expect(body.sources[0]).toMatchObject({
      status: "quarantined",
      reason: "partial-scan-without-list-active-evidence",
      httpStatus: 206,
      pagesFetched: 2,
      partial: true,
      detailFailures: 1,
    });
    expect(body.summary).toMatchObject({
      partialSources: 1,
      detailFailureSources: 1,
    });
    expect(normalizeJobPostingMock).not.toHaveBeenCalled();
    expect(writeJobPostingCacheMock).not.toHaveBeenCalled();
  });

  it("propagates collector status/pages metadata when partial evidence is explicit", async () => {
    collectorMock.mockResolvedValue({
      jobs: [posting("source-one")],
      partial: true,
      detailFailures: 1,
      status: 206,
      pagesFetched: 3,
      activeEvidence: true,
      activeListingCount: 1,
    });

    const response = await POST(request());
    const body = await response.json();

    expect(body.summary.writtenSources).toBe(1);
    expect(writeJobPostingCacheMock).toHaveBeenCalledWith(
      expect.objectContaining({
        scan: expect.objectContaining({
          httpStatus: 206,
          pagesFetched: 3,
          activeListingCount: 1,
          notes: "status=unknown;partial=true;detailFailures=1;failures=0",
        }),
      }),
    );
  });

  it("consumes metadata attached to the collector's array-compatible result", async () => {
    const jobs = [posting("source-one")];
    Object.defineProperties(jobs, {
      status: { value: "complete" },
      partial: { value: false },
      httpStatus: { value: 200 },
      pagesFetched: { value: 4 },
      detailFailures: { value: [] },
      failures: { value: [] },
    });
    collectorMock.mockResolvedValue(jobs);

    await POST(request());

    expect(writeJobPostingCacheMock).toHaveBeenCalledWith(
      expect.objectContaining({
        scan: expect.objectContaining({
          httpStatus: 200,
          pagesFetched: 4,
        }),
      }),
    );
  });

  it("fails an upstream status without normalizing or writing", async () => {
    collectorMock.mockResolvedValue({
      jobs: [posting("source-one")],
      status: 503,
      pagesFetched: 1,
    });

    const response = await POST(request());
    const body = await response.json();

    expect(body.sources[0]).toMatchObject({
      status: "failed",
      reason: "upstream-status:503",
      httpStatus: 503,
      pagesFetched: 1,
    });
    expect(normalizeJobPostingMock).not.toHaveBeenCalled();
    expect(writeJobPostingCacheMock).not.toHaveBeenCalled();
  });

  it("quarantines postings outside the configured public host policy", async () => {
    collectorMock.mockResolvedValue([
      posting("source-one", {
        applicationUrl: "https://untrusted.example/jobs/one",
      }),
    ]);

    const response = await POST(request());
    const body = await response.json();

    expect(body.sources[0]).toMatchObject({
      status: "quarantined",
      reason: "unsafe-url-or-host",
    });
    expect(normalizeJobPostingMock).not.toHaveBeenCalled();
    expect(writeJobPostingCacheMock).not.toHaveBeenCalled();
  });

  it("times out a cache write without blocking another source", async () => {
    vi.useFakeTimers();
    try {
      sourceList.splice(
        0,
        sourceList.length,
        source("slow"),
        source("healthy"),
      );
      collectorMock.mockResolvedValue([posting("slow")]);
      collectorMock.mockImplementation(
        async (config: { sourceId?: string }) => [
          posting(config.sourceId ?? "healthy"),
        ],
      );
      writeJobPostingCacheMock.mockImplementation(
        (input: { sourceId?: string }) =>
          input.sourceId === "slow"
            ? new Promise<void>(() => undefined)
            : Promise.resolve(),
      );

      const pending = POST(request());
      await vi.advanceTimersByTimeAsync(4_100);
      const response = await pending;
      const body = await response.json();

      expect(body.sources).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            sourceId: "slow",
            status: "failed",
            reason: "cache-write-timeout",
          }),
          expect.objectContaining({ sourceId: "healthy", status: "written" }),
        ]),
      );
    } finally {
      vi.useRealTimers();
    }
  });
});
