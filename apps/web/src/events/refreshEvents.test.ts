// @vitest-environment node
import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EventsRefreshReportSchema } from "./refreshReport";
import { emptyFeedResult } from "./feedResult";
import { EVENT_FEEDS } from "./feeds";
import { refreshEvents, type RefreshEventsInput } from "./refreshEvents";
import type { EventSourceRecord } from "./schema";

const now = new Date("2026-09-25T12:00:00.000Z");
const feeds = EVENT_FEEDS.filter((feed) => feed.relevance === "all");
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
});
afterEach(() => vi.useRealTimers());

const first = feeds[0]!;
const second = feeds[1]!;

function record(
  id: string,
  overrides: Partial<EventSourceRecord> = {},
): EventSourceRecord {
  return {
    id,
    name: "Founder Session",
    eventFamily: "Founder Session",
    type: "meetup",
    status: "upcoming",
    dateOrCadence: "2026-10-01 10:00 AM to 11:00 AM",
    host: "Buffalo builders",
    venue: "1432 Niagara Street, Buffalo, NY",
    audience: "founders",
    sourceUrl: `https://example.org/${id}`,
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: "2026-10-01",
    isRecurring: false,
    feedId: null,
    ...overrides,
  };
}

function input(
  overrides: Partial<RefreshEventsInput> = {},
): RefreshEventsInput {
  return {
    csvRecords: [],
    previous: [],
    registry: {
      status: "read",
      reason: null,
      approvedFeeds: [],
      eventRecords: [],
    },
    now,
    mode: "dry-run",
    run: null,
    cache: { read: async () => undefined, write: async () => undefined },
    sourcePagesEnabled: false,
    sourcePages: Object.assign(
      async () => {
        throw new Error("Unexpected page read");
      },
      { reads: () => 0 },
    ),
    jevLatenciesMs: [],
    readFeed: async () => {
      throw new Error("offline");
    },
    ...overrides,
  };
}

const addedFeedIds = new Set([
  "jsonld-town-ballroom",
  "squarespace-kavinoky",
  // Builder-scene sources, November 17, 2026.
  "tribe-squeaky-wheel",
  "meetup-serendipitylabssenecaone",
  "meetup-wnyybp",
  "luma-upstate-venture-connect",
  "luma-bootsector",
  // Holiday-season sources, November 19, 2026.
  "tribe-buffalo-place",
  "tribe-buffalo-jewish-federation",
  "tribe-clarence-chamber",
  "tribe-feedmore-wny",
  "tribe-wny-prism",
  // Tech community calendars, December 14, 2026.
  "meetup-bit-haven-hackerspace",
]);

function digest(value: Awaited<ReturnType<typeof refreshEvents>>) {
  expect(value.report.feedRuns.map((run) => run.feedId)).toEqual(
    EVENT_FEEDS.map((feed) => feed.id),
  );
  const addedRuns = value.report.feedRuns.filter((run) =>
    addedFeedIds.has(run.feedId),
  );
  expect(addedRuns).toHaveLength(addedFeedIds.size);
  for (const run of addedRuns) {
    expect(run).toMatchObject({ observed: 0, published: 0, rejected: [] });
  }
  // Keep the historical comparison for existing sources; only the two new
  // registry entries added since add feed runs to these offline refresh results.
  return createHash("sha256")
    .update(
      JSON.stringify({
        ...value,
        report: {
          ...value.report,
          feedRuns: value.report.feedRuns.filter(
            (run) => !addedFeedIds.has(run.feedId),
          ),
        },
      }),
    )
    .digest("hex");
}

// Captured from the fae9f4005 refresh script with the same offline inputs.
describe("Events refresh publication", () => {
  it("rejects admin collisions and retains registry records before scoring when its read fails", async () => {
    const csv = record("csv");
    const previous = record("registry", { venue: "Seneca One", builderFit: 2 });
    const result = await refreshEvents(
      input({
        csvRecords: [csv],
        previous: [previous],
        registry: {
          status: "failed",
          reason: "offline",
          approvedFeeds: [],
          eventRecords: [record("csv", { name: "Must not replace CSV" })],
        },
      }),
    );
    expect(result.artifact.records).toEqual([csv, previous]);
    expect(result.report.registry).toMatchObject({
      status: "failed",
      adminEventCount: 0,
      retainedRecordCount: 1,
      rejected: ["csv: id is already a curated CSV row"],
    });
    expect(result.report.builderFitUnscored).toBe(1);
    expect(result.report.curatedChecks.status).toBe("skipped");
    expect(result.failed).toBe(true);
    expect(EventsRefreshReportSchema.safeParse(result.report).success).toBe(
      true,
    );
    expect(digest(result)).toBe(
      "10bc8093b7eb54873dc513b7fd5b3b12472275cf9906ce97af7d2e7f671865bf",
    );
  });

  it("repairs feed published counts after cross-feed dedupe and keeps previous scores", async () => {
    const a = record("first", { feedId: first.id });
    const b = record("second", { feedId: second.id });
    const result = await refreshEvents(
      input({
        previous: [
          { ...a, builderFit: 2 },
          { ...b, builderFit: 2 },
        ],
        readFeed: async (feed) => ({
          result: {
            ...emptyFeedResult(),
            records:
              feed.id === first.id ? [a] : feed.id === second.id ? [b] : [],
          },
          page: null,
          completeness: { kind: "complete" },
        }),
      }),
    );
    expect(result.report.dedupe.merges).toHaveLength(1);
    const loser = result.report.dedupe.merges[0]!.loser;
    expect(
      result.report.feedRuns.find((run) => run.feedId === loser.feedId)
        ?.published,
    ).toBe(0);
    expect(result.artifact.records).toHaveLength(1);
    expect(result.artifact.records[0]?.builderFit).toBe(2);
    expect(result.report.builderFitUnscored).toBe(0);
    expect(result.failed).toBe(false);
    expect(EventsRefreshReportSchema.safeParse(result.report).success).toBe(
      true,
    );
    expect(digest(result)).toBe(
      "2e276aca58259e91288e40677543d56d746dd7c9e52fc20196a87ec227f4ddb4",
    );
  });

  it("checks curated removals before dedupe and records their source evidence", async () => {
    const csv = record("removed");
    const result = await refreshEvents(
      input({
        csvRecords: [csv],
        sourcePagesEnabled: true,
        sourcePages: Object.assign(
          async (url: string) => ({
            outcome: "gone" as const,
            url,
            httpStatus: 410,
            readAt: now.toISOString(),
          }),
          { reads: () => 1 },
        ),
      }),
    );
    expect(result.report.curatedChecks).toMatchObject({
      status: "read",
      checked: 1,
      gone: 1,
      hidden: 1,
    });
    expect(result.artifact.records[0]?.status).toBe("inactive");
    expect(result.report.dedupe.merges).toEqual([]);
    expect(result.report.sourcePages.networkReads).toBe(1);
    expect(EventsRefreshReportSchema.safeParse(result.report).success).toBe(
      true,
    );
    expect(digest(result)).toBe(
      "d2215249362a539c48b06c08bed21684e8f7ec35b45da26d260034137cdaf619",
    );
  });
});
