import "@/jobs/collectors/testRobots";
import { type PageEventFacts } from "./sourceFacts";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  matchPageEvent,
  sourcePageReader,
  type SourcePageCache,
  type SourcePageRead,
} from "./sourcePage";
import { fileSourcePageCache } from "./sourcePageFileCache";

import { HostThrottle } from "@/jobs/collectors/hostThrottle";
import type { CollectorFetcher } from "@/jobs/collectors/types";

const URL = "https://example.org/events/hack-night";
const PAGE = `<html><head><script type="application/ld+json">${JSON.stringify({
  "@context": "https://schema.org",
  "@type": "Event",
  name: "Hack Night",
  url: URL,
  startDate: "2026-10-22T18:00:00-04:00",
  endDate: "2026-10-22T20:00:00-04:00",
  eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
  location: {
    "@type": "Place",
    name: "Hatch",
    address: "1 Ellicott St, Buffalo, NY",
  },
})}</script></head><body><h1>Hack Night</h1><p>Thursday, October 22</p></body></html>`;

function memoryCache(): SourcePageCache & {
  entries: Map<string, SourcePageRead>;
} {
  const entries = new Map<string, SourcePageRead>();
  return {
    entries,
    get: (url) => entries.get(url),
    set: (url, read) => {
      entries.set(url, read);
    },
  };
}

function counting(respond: (url: string) => Response) {
  const calls: string[] = [];
  const fetcher: CollectorFetcher = async (input) => {
    calls.push(input);
    return respond(input);
  };
  return { calls, fetcher };
}

const fast = () =>
  new HostThrottle(() => ({ concurrency: 4, minIntervalMs: 0 }));

let clock = new Date("2026-10-19T12:00:00.000Z");
const now = () => clock;

describe("sourcePageReader", () => {
  it("reads a page's events and text, and reuses the read within its TTL", async () => {
    clock = new Date("2026-10-19T12:00:00.000Z");
    const cache = memoryCache();
    const { calls, fetcher } = counting(
      () => new Response(PAGE, { status: 200 }),
    );
    const reader = sourcePageReader({
      userAgent: "test",
      fetcher,
      throttle: fast(),
      cache,
      now,
      ttlMs: 60_000,
    });
    const first = await reader(URL);
    expect(first).toMatchObject({
      outcome: "read",
      httpStatus: 200,
      readAt: "2026-10-19T12:00:00.000Z",
    });
    expect(first.outcome === "read" && first.events[0]).toMatchObject({
      name: "Hack Night",
      startDate: "2026-10-22T18:00:00-04:00",
    });
    expect(first.outcome === "read" && first.text).toContain("Hack Night");

    expect(await reader(URL)).toBe(first);
    expect(calls).toHaveLength(1);

    clock = new Date("2026-10-19T12:02:00.000Z");
    await reader(URL);
    expect(calls).toHaveLength(2);
    expect(reader.reads()).toBe(2);
  });

  it("calls 404 and 410 gone, caches it, and never caches a failure", async () => {
    clock = new Date("2026-10-19T12:00:00.000Z");
    const cache = memoryCache();
    const { fetcher } = counting((url) =>
      url.endsWith("gone")
        ? new Response("missing", { status: 410 })
        : new Response("forbidden", { status: 403 }),
    );
    const reader = sourcePageReader({
      userAgent: "test",
      fetcher,
      throttle: fast(),
      cache,
      now,
    });
    expect(await reader("https://example.org/gone")).toMatchObject({
      outcome: "gone",
      httpStatus: 410,
    });
    expect(await reader("https://example.org/blocked")).toMatchObject({
      outcome: "failed",
      httpStatus: 403,
    });
    expect([...cache.entries.keys()]).toEqual(["https://example.org/gone"]);
  });

  it("rejects a non-URL and stops at the read budget without fetching", async () => {
    const { calls, fetcher } = counting(
      () => new Response(PAGE, { status: 200 }),
    );
    const reader = sourcePageReader({
      userAgent: "test",
      fetcher,
      throttle: fast(),
      maxReads: 1,
      now,
    });
    expect(await reader("not a url")).toMatchObject({
      outcome: "failed",
      httpStatus: null,
      reason: "not a URL",
    });
    await reader("https://example.org/one");
    expect(await reader("https://example.org/two")).toMatchObject({
      outcome: "failed",
      reason: "read budget of 1 pages used this run",
    });
    expect(calls).toEqual(["https://example.org/one"]);
  });

  it("reports a thrown non-HTTP error as a failed read", async () => {
    const reader = sourcePageReader({
      userAgent: "test",
      fetcher: async () => {
        throw new Error("socket hang up");
      },
      throttle: fast(),
      now,
    });
    const result = await reader("https://example.org/down");
    expect(result.outcome).toBe("failed");
    expect(result.outcome === "failed" && result.reason).toMatch(/socket/);
  });
});

describe("matchPageEvent", () => {
  const event = (overrides: Partial<PageEventFacts>): PageEventFacts => ({
    name: null,
    url: null,
    startDate: null,
    endDate: null,
    status: "scheduled",
    attendance: null,
    place: null,
    ...overrides,
  });
  const dateOf = (iso: string) => iso.slice(0, 10);
  const input = {
    startDate: "2026-10-22",
    sourceUrl: "https://example.org/e/1/",
    today: "2026-10-19",
  };

  it("prefers the same date and URL, then the same date", () => {
    const sameDate = event({ startDate: "2026-10-22T18:00" });
    const both = event({
      startDate: "2026-10-22T19:00",
      url: "https://example.org/e/1",
    });
    expect(matchPageEvent([sameDate, both], input, dateOf)).toBe(both);
    expect(matchPageEvent([sameDate], input, dateOf)).toBe(sameDate);
  });

  it("matches by URL only when the page event can speak for this date", () => {
    const sameUrl = (startDate: string, endDate: string | null) =>
      event({ url: "https://example.org/e/1", startDate, endDate });
    expect(
      matchPageEvent([sameUrl("2026-10-29", null)], input, dateOf),
    ).not.toBeNull();
    // Over before today.
    expect(
      matchPageEvent(
        [sameUrl("2026-10-01", "2026-10-02"), event({ url: "bad url" })],
        input,
        dateOf,
      ),
    ).toBeNull();
    // A season-long series range.
    expect(
      matchPageEvent([sameUrl("2026-02-17", "2026-12-15")], input, dateOf),
    ).toBeNull();
  });

  it("falls back to a page's only event, and to nothing with no start date", () => {
    const only = event({ startDate: "2026-10-30" });
    expect(matchPageEvent([only], input, dateOf)).toBe(only);
    expect(matchPageEvent([only], { ...input, startDate: null }, dateOf)).toBe(
      only,
    );
    expect(matchPageEvent([only, only], input, dateOf)).toBeNull();
  });
});

describe("fileSourcePageCache", () => {
  let dir: string | null = null;
  afterEach(() => {
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
      dir = null;
    }
  });

  const gone = (url: string, readAt: string): SourcePageRead => ({
    outcome: "gone",
    url,
    httpStatus: 404,
    readAt,
  });

  it("saves reads, drops week-old ones, and loads them back", () => {
    dir = mkdtempSync(join(tmpdir(), "source-pages-"));
    const path = join(dir, "nested", "cache.json");
    const cache = fileSourcePageCache(path);
    expect(cache.get("https://a")).toBeUndefined();
    cache.set("https://a", gone("https://a", "2026-10-19T00:00:00.000Z"));
    cache.set("https://old", gone("https://old", "2026-10-01T00:00:00.000Z"));
    cache.save(new Date("2026-10-19T12:00:00.000Z"));

    expect(Object.keys(JSON.parse(readFileSync(path, "utf8")))).toEqual([
      "https://a",
    ]);
    const reloaded = fileSourcePageCache(path);
    expect(reloaded.get("https://a")).toMatchObject({ outcome: "gone" });
    expect(reloaded.get("https://old")).toBeUndefined();
  });

  it("skips malformed entries and starts empty from an unreadable file", () => {
    dir = mkdtempSync(join(tmpdir(), "source-pages-"));
    const path = join(dir, "cache.json");
    writeFileSync(
      path,
      JSON.stringify({
        "https://ok": gone("https://ok", "2026-10-19T00:00:00.000Z"),
        "https://bad": { outcome: "read" },
      }),
    );
    const cache = fileSourcePageCache(path);
    expect(cache.get("https://ok")).toBeDefined();
    expect(cache.get("https://bad")).toBeUndefined();

    writeFileSync(path, "not json");
    expect(fileSourcePageCache(path).get("https://ok")).toBeUndefined();
  });
});
