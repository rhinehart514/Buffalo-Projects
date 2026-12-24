import { CollectorError } from "@/lib/http/collectionTransport";
import { JobsRefreshReportSchema } from "../refreshReport";
import "@/lib/http/testRobots";

import { describe, expect, it, vi } from "vitest";

import { JOB_COLLECTOR_CONFIGS } from "../collectorConfigs";
import { refreshJobs, type JobsRefreshInput } from "../refreshJobs";
import { JOBS_SNAPSHOT_SCHEMA_VERSION } from "../schema";

const collect = vi.fn<NonNullable<JobsRefreshInput["collectSource"]>>();

const source = JOB_COLLECTOR_CONFIGS[0]!;
const NOW = new Date("2026-11-05T12:00:00.000Z");

function input(): JobsRefreshInput {
  return {
    collectSource: collect,
    now: NOW,
    options: {
      sourceId: source.sourceId,
      baselineDir: null,
      dryRun: true,
      validateOnly: false,
      acceptGrowth: false,
      acceptDrop: false,
    },
    existing: null,
    ledger: null,
    previousDescriptions: [],
    run: null,
    extractionCache: {
      read: vi.fn().mockResolvedValue(undefined),
      write: vi.fn(),
    },
  };
}

function collected(waits: number) {
  return {
    status: "complete",
    failures: [],
    detailFailures: [],
    goneDetails: [],
    evidence: { rateLimitWaits: waits, rateLimitWaitMs: waits * 1000 },
    jobs: [
      {
        externalId: "REQ/123",
        title: "Technician",
        employer: "Advance Auto Parts",
        applicationUrl: "https://example.com/REQ/123?source=board",
        location: "Buffalo, NY",
        description: "Maintain equipment.",
        freshness: "current",
      },
    ],
  };
}

describe("jobs refresh use case", () => {
  it("returns a matching snapshot and sidecar without writing artifacts or leaking rate-limit state across runs", async () => {
    collect
      .mockResolvedValueOnce(collected(2))
      .mockResolvedValueOnce(collected(0));
    const first = await refreshJobs(input());
    const second = await refreshJobs(input());
    const id = `${source.sourceId}:req-123`;
    expect(first.report.validationErrors).toEqual([]);
    expect(first.report.published).toBe(false);
    expect(first.snapshot).toMatchObject({
      schemaVersion: JOBS_SNAPSHOT_SCHEMA_VERSION,
      generatedAt: NOW.toISOString(),
      jobs: [
        {
          id,
          applicationUrl: "https://example.com/REQ/123?source=board",
          description: null,
        },
      ],
    });
    expect(first.descriptions).toMatchObject({
      generatedAt: NOW.toISOString(),
      descriptions: [{ id, text: "Maintain equipment." }],
    });
    expect(first.snapshot?.coverage.activePostingCount).toBe(1);
    expect(first.snapshot?.sourceRuns[0]?.published).toBe(1);
    expect(first.report.rateLimitWaits).toEqual({
      [source.sourceId]: { waits: 2, waitMs: 2000 },
    });
    expect(second.report.rateLimitWaits).toEqual({});
    expect(second.snapshot).toEqual(first.snapshot);
    expect(second.descriptions).toEqual(first.descriptions);
  });

  it("runs 43North's board like any other source and keeps its own rules", async () => {
    const row = (jobId: string, location: string) => ({
      applicationWindow: { status: "accepting" },
      applyUrl: `https://jobs.ashbyhq.com/example/${jobId}`,
      companyName: "Example Portfolio Company",
      jobId,
      locations: [location],
      title: `Engineer ${jobId}`,
      url: `https://jobs.ashbyhq.com/example/${jobId}`,
    });
    const rows = [
      row("described", "Buffalo, NY"),
      row("gone", "Buffalo, NY"),
      row("abroad", "Lahore, Pakistan"),
    ];
    const board = async (input: string | URL) => {
      const url = String(input);
      if (url === "https://jobs.43north.org/jobs") {
        return new Response(
          '<script>window.serverInitialData = {"csrfToken":"csrf"};</script>',
          { headers: { "set-cookie": "session=value; Path=/" } },
        );
      }
      if (url.endsWith("/search-jobs/")) {
        return Response.json({
          total: rows.length,
          jobs: rows,
          meta: { size: rows.length },
        });
      }
      return url.endsWith("/gone")
        ? new Response("", { status: 404 })
        : new Response(
            '<script type="application/ld+json">{"@type":"JobPosting","description":"Build things.","employmentType":"FULL_TIME"}</script>',
          );
    };
    const args = input();
    args.options.sourceId = "43north";
    delete args.collectSource;
    vi.stubGlobal("fetch", board);
    const { report, snapshot, descriptions } = await refreshJobs(args).finally(
      () => vi.unstubAllGlobals(),
    );

    expect(snapshot?.sourceRuns).toMatchObject([
      { collector: "consider", status: "healthy", observed: 3, published: 2 },
    ]);
    expect(
      snapshot?.jobs.map((job) => [
        job.externalId,
        job.employmentType,
        job.evidenceBasis,
        job.source.verifiedAt,
      ]),
    ).toEqual([
      ["described", "full_time", "source-reported", "2026-11-05"],
      ["gone", "unknown", "source-reported", "2026-11-05"],
    ]);
    expect(descriptions?.descriptions).toMatchObject([
      { text: "Build things." },
    ]);
    expect(report.liveness?.signals.dead).toBe(1);
  });

  it("validates an existing generation without collecting sources or reading descriptions", async () => {
    collect.mockResolvedValueOnce(collected(0));
    const generated = await refreshJobs(input());
    collect.mockClear();
    const args = input();
    args.options.validateOnly = true;
    args.existing = generated.snapshot;
    const checked = await refreshJobs(args);
    expect(checked.report.mode).toBe("validate");
    expect(checked.report.validationErrors).toEqual([]);
    expect(checked.snapshot).toBeNull();
    expect(collect).not.toHaveBeenCalled();
  });
  it("retains structured acquisition failures in diagnostics without changing snapshot source runs", async () => {
    collect.mockRejectedValueOnce(
      new CollectorError(
        "Collector request timed out after 45000ms",
        "timeout",
      ),
    );
    const result = await refreshJobs(input());
    expect(result.report.sourceFailures?.[source.sourceId]).toEqual([
      {
        kind: "listing",
        code: "timeout",
        message: "Collector request timed out after 45000ms",
        httpStatus: null,
        url: null,
        externalId: null,
      },
    ]);
    expect(JobsRefreshReportSchema.parse(result.report).sourceFailures).toEqual(
      result.report.sourceFailures,
    );
    expect(result.snapshot?.sourceRuns[0]).not.toHaveProperty("failures");
  });

  it("tries a source a robots.txt 429 stopped once more after the lane rests", async () => {
    collect.mockReset();
    collect
      .mockRejectedValueOnce(
        new CollectorError(
          "robots.txt on x.wd5.myworkdayjobs.com could not be read (HTTP 429)",
          "robots_unavailable",
          429,
        ),
      )
      .mockResolvedValueOnce(collected(1));
    const slept: number[] = [];
    const result = await refreshJobs({
      ...input(),
      sleep: async (ms) => {
        slept.push(ms);
      },
    });
    expect(collect).toHaveBeenCalledTimes(2);
    expect(slept).toEqual([90_000]);
    expect(result.snapshot?.sourceRuns[0]?.status).not.toBe("failed");
    expect(result.snapshot?.jobs).toHaveLength(1);
    expect(result.report.rateLimitWaits[source.sourceId]).toEqual({
      waits: 1,
      waitMs: 1000,
    });
  });

  it("does not retry a source that failed for another reason, and a second 429 stands", async () => {
    collect.mockReset();
    collect.mockRejectedValueOnce(
      new CollectorError("Collector request failed with HTTP 503", "http", 503),
    );
    const slept: number[] = [];
    const sleep = async (ms: number) => {
      slept.push(ms);
    };
    await refreshJobs({ ...input(), sleep });
    expect(collect).toHaveBeenCalledTimes(1);
    expect(slept).toEqual([]);

    collect.mockReset();
    const limited = new CollectorError(
      "Collector request failed with HTTP 429",
      "http",
      429,
    );
    collect.mockRejectedValueOnce(limited).mockRejectedValueOnce(limited);
    const result = await refreshJobs({ ...input(), sleep });
    expect(collect).toHaveBeenCalledTimes(2);
    expect(result.report.sourceFailures?.[source.sourceId]?.[0]).toMatchObject({
      code: "http",
      httpStatus: 429,
    });
  });

  it("does not rest and retry a source a bot challenge stopped", async () => {
    collect.mockReset();
    collect.mockRejectedValueOnce(
      new CollectorError(
        "x.wd5.myworkdayjobs.com answered with a Cloudflare bot challenge (HTTP 429)",
        "challenged",
        429,
      ),
    );
    const slept: number[] = [];
    const result = await refreshJobs({
      ...input(),
      sleep: async (ms) => {
        slept.push(ms);
      },
    });
    expect(collect).toHaveBeenCalledTimes(1);
    expect(slept).toEqual([]);
    expect(result.report.sourceFailures?.[source.sourceId]?.[0]).toMatchObject({
      code: "challenged",
      httpStatus: 429,
    });
  });
});
