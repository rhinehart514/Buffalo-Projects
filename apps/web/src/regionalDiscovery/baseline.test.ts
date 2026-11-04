import { afterEach, describe, expect, it, vi } from "vitest";
import { loadProductionBaseline } from "./baseline";

const response = <T>(value: T) =>
  new Response(JSON.stringify(value), {
    headers: { "Content-Type": "application/json" },
  });
const jobs = (
  rows: unknown[],
  nextCursor: string | null = null,
  total = rows.length,
  version = "v1",
) => ({
  jobs: rows,
  pagination: {
    nextCursor,
    hasMore: nextCursor !== null,
    totalMatching: total,
  },
  coverage: { snapshotGeneratedAt: version },
});
const events = (
  rows: unknown[],
  total = rows.length,
  nextOffset: number | null = null,
) => ({
  result: {
    structuredContent: {
      events: rows,
      pagination: { totalMatching: total, nextOffset },
      coverage: { generatedAt: "v1" },
    },
  },
});

afterEach(() => vi.unstubAllGlobals());

describe("live production comparison baseline", () => {
  it("follows both paginations, collects canonical URLs and keeps names separate", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        response(
          jobs(
            [
              {
                id: "a",
                employer: "Org",
                title: "  New   Program  ",
                applicationUrl: "https://example.com/job?utm_source=x",
                source: { careersUrl: "https://example.com/careers" },
              },
            ],
            "next",
            2,
          ),
        ),
      )
      .mockResolvedValueOnce(
        response(
          jobs(
            [{ id: "b", applicationUrl: "https://example.com/job2" }],
            null,
            2,
          ),
        ),
      )
      .mockResolvedValueOnce(
        response(
          events(
            [{ id: "e", host: "Host", sourceUrl: "https://example.com/event" }],
            2,
            1,
          ),
        ),
      )
      .mockResolvedValueOnce(
        response(events([{ id: "e2", organization: { name: "Org2" } }], 2)),
      );
    vi.stubGlobal("fetch", fetchMock);
    const baseline = await loadProductionBaseline();
    expect(baseline.complete).toBe(true);
    expect(baseline.counts).toMatchObject({ jobs: 2, events: 2, requests: 4 });
    expect(baseline.urls).toContain("https://example.com/job");
    expect(baseline.entityNames).toEqual(["Host", "Org", "Org2"]);
    expect(baseline.recordTitles).toContain("new program");
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain("cursor=next");
    expect(
      JSON.parse(fetchMock.mock.calls[3]?.[1].body).params.arguments.offset,
    ).toBe(1);
  });

  it("does not certify completeness when the advertised total exceeds accessible inventory", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(response(jobs([{ id: "a" }], null, 2)))
        .mockResolvedValueOnce(response(events([]))),
    );
    const baseline = await loadProductionBaseline();
    expect(baseline.complete).toBe(false);
    expect(
      baseline.limitations.some((value) =>
        value.startsWith("Jobs baseline is incomplete"),
      ),
    ).toBe(true);
  });

  it("retains observed records but refuses completeness across snapshot changes", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          response(
            jobs([{ id: "a", url: "https://example.com/a" }], "next", 2),
          ),
        )
        .mockResolvedValueOnce(response(jobs([{ id: "b" }], null, 2, "v2")))
        .mockResolvedValueOnce(response(events([]))),
    );
    const baseline = await loadProductionBaseline();
    expect(baseline.complete).toBe(false);
    expect(baseline.urls).toContain("https://example.com/a");
    expect(baseline.limitations).toContain(
      "Jobs baseline incomplete: Jobs snapshot changed while paging",
    );
  });

  it("detects repeated pages and reports transport errors without declaring empty coverage", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(response(jobs([{ id: "a" }], "next", 2)))
        .mockResolvedValueOnce(response(jobs([{ id: "a" }], null, 2)))
        .mockResolvedValueOnce(new Response("rate limited", { status: 429 })),
    );
    const baseline = await loadProductionBaseline();
    expect(baseline.complete).toBe(false);
    expect(baseline.counts.jobs).toBe(1);
    expect(baseline.limitations).toContain(
      "Jobs baseline incomplete: Jobs repeated or missing identity",
    );
    expect(baseline.limitations).toContain(
      "Events baseline incomplete: HTTP 429",
    );
  });

  it("crosses the MCP offset cap with overlapping date windows and checks the original total", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response(jobs([])))
      .mockResolvedValueOnce(
        response(events([{ id: "e1", nextDate: "2026-11-05" }], 3, 1050)),
      )
      .mockResolvedValueOnce(
        response(
          events(
            [
              { id: "e1", nextDate: "2026-11-05" },
              { id: "e2", nextDate: "2026-11-06" },
              { id: "e3", nextDate: "2026-11-07" },
            ],
            3,
          ),
        ),
      );
    vi.stubGlobal("fetch", fetchMock);
    const baseline = await loadProductionBaseline();
    expect(baseline.complete).toBe(true);
    expect(baseline.counts.events).toBe(3);
    expect(
      JSON.parse(fetchMock.mock.calls[2]?.[1].body).params.arguments,
    ).toMatchObject({ from: "2026-11-05", offset: 0 });
  });
});
