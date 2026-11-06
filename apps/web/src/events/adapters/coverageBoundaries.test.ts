import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { pageAdapter } from "./page";
import { sheasAdapter } from "./sheas";
import { squarespaceAdapter } from "./squarespace";
import { EVENT_FEEDS, type EventFeed } from "../feeds";
import { EVENT_SOURCE_DISCOVERY } from "../sourceAdapters";

import { allowAllRobots } from "@/lib/http/robots";

const now = new Date("2026-09-25T12:00:00Z");
function feed(format: EventFeed["format"]) {
  const found = EVENT_FEEDS.find((source) => source.format === format);
  if (!found) {throw new Error(`Missing ${format} fixture`);}
  return found;
}

describe("event adapter boundaries", () => {
  it("reads Shea's and Squarespace through prefetched and fetched paths", async () => {
    for (const [adapter, source, body, count] of [
      [sheasAdapter, feed("sheas"), "[]", 0],
      [
        squarespaceAdapter,
        feed("squarespace"),
        readFileSync(
          resolve(process.cwd(), "src/events/__fixtures__/wnylc-events.html"),
          "utf8",
        ),
        3,
      ],
    ] as const) {
      for (const prefetched of [body, undefined]) {
        const result = await adapter.read(
          source,
          {
            now,
            robots: allowAllRobots,
            fetcher: async (url) => {
              expect(url).toBe(source.url);
              return new Response(body);
            },
          },
          prefetched,
        );
        expect(result.completeness).toEqual({ kind: "complete" });
        expect(result.result.records).toHaveLength(count);
        expect(result.page).toBeNull();
      }
    }
  });
  it("reports unread page decisions as partial without inventing event facts", async () => {
    const source = feed("page");
    const html =
      "<h1>Build night</h1><p>October 10, 2026 at 6:00 PM. Build things in Buffalo.</p>";
    const partial = await pageAdapter.read(source, { now }, html);
    expect(partial.page?.pending).toBeGreaterThan(0);
    expect(partial.result.records).toEqual([]);
    expect(partial.completeness.kind).toBe("partial");
    const complete = await pageAdapter.read(source, {
      now,
      robots: allowAllRobots,
      fetcher: async () => new Response("<p>No scheduled events.</p>"),
    });
    expect(complete.completeness).toEqual({ kind: "complete" });
    expect(complete.page).toEqual({ blocks: 0, pending: 0 });
    expect(
      pageAdapter.discover?.(html, new URL(source.url), { now }),
    ).toMatchObject({
      format: "page",
      url: source.url,
      text: html,
      allowedHosts: [new URL(source.url).hostname],
    });
  });
  it("tries structured discovery before the text-only fallback", () => {
    expect(EVENT_SOURCE_DISCOVERY.at(-1)?.format).toBe("page");
    expect(
      EVENT_SOURCE_DISCOVERY.every(
        (adapter) => typeof adapter.discover === "function",
      ),
    ).toBe(true);
    expect(
      EVENT_SOURCE_DISCOVERY.map((adapter) => adapter.discoveryOrder),
    ).toEqual(
      [...EVENT_SOURCE_DISCOVERY.map((adapter) => adapter.discoveryOrder)].sort(
        (a, b) => (a ?? 0) - (b ?? 0),
      ),
    );
  });
});
