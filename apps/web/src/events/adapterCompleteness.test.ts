import "@/jobs/collectors/testRobots";
import { describe, expect, it, vi } from "vitest";

import { EVENT_FEEDS } from "./feeds";
import { readEventFeed } from "./sourceReader";

const now = new Date("2026-10-23T12:00:00Z");

describe("source read completeness", () => {
  it("reports an unvisited Tribe next page and paces after a prefetched first page", async () => {
    const feed = EVENT_FEEDS.find((source) => source.id === "tribe-bpo")!;
    const body = JSON.stringify({
      events: [],
      total: 500,
      next_rest_url: `${feed.url}?page=2`,
    });
    const sleep = vi.fn(() => Promise.resolve());
    const fetcher = vi.fn(() => Promise.resolve(new Response(body)));
    const read = await readEventFeed(feed, { now, sleep, fetcher }, body);
    expect(read.completeness.kind).toBe("partial");
    expect(fetcher).toHaveBeenCalledTimes(7);
    expect(sleep).toHaveBeenCalledTimes(7);
  });
  it("distinguishes a capped LibCal day from an empty complete calendar", async () => {
    const feed = {
      ...EVENT_FEEDS.find(
        (source) => source.id === "libcal-buffalo-erie-library",
      )!,
      horizonDays: 1,
    };
    const read = (total_results: number) =>
      readEventFeed(feed, {
        now,
        sleep: () => Promise.resolve(),
        fetcher: () =>
          Promise.resolve(
            new Response(JSON.stringify({ total_results, results: [] })),
          ),
      });
    expect((await read(501)).completeness.kind).toBe("partial");
    expect((await read(0)).completeness.kind).toBe("complete");
  });
});
