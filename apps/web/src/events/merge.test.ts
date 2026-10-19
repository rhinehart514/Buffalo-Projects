import { describe, expect, it } from "vitest";

import { EVENT_FEEDS } from "./feeds";
import { emptyFeedResult } from "./ics";
import { mergeEventRecords } from "./merge";
import type { EventSourceRecord } from "./schema";

const feed = EVENT_FEEDS[0]!;
const attemptedAt = "2026-09-25T12:00:00.000Z";

function event(id: string, dateOrCadence: string): EventSourceRecord {
  return {
    id,
    name: "Founder Session",
    eventFamily: "Founder Session",
    type: "meetup",
    status: "upcoming",
    dateOrCadence,
    host: feed.organization,
    venue: "Buffalo, NY",
    audience: "founders",
    sourceUrl: feed.url,
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: dateOrCadence.slice(0, 10),
    isRecurring: false,
    feedId: feed.id,
  };
}

function success(records: EventSourceRecord[]) {
  return {
    feed,
    attemptedAt,
    outcome: { ok: true as const, result: { ...emptyFeedResult(), records } },
  };
}

describe("event feed merging", () => {
  it("keeps two same-name sessions at different times on one source page", () => {
    const records = [
      event("morning", "2026-10-01 10:00 AM to 11:00 AM"),
      event("afternoon", "2026-10-01 2:00 PM to 3:00 PM"),
    ];
    const merged = mergeEventRecords({
      curated: [],
      previous: [],
      attempts: [success(records)],
    });
    expect(merged.records.map((record) => record.id)).toEqual([
      "morning",
      "afternoon",
    ]);
  });

  it("retains upcoming records when a parsed feed suddenly becomes empty, then ages them out", () => {
    const previous = [event("old", "2026-10-01")];
    const held = mergeEventRecords({
      curated: [],
      previous,
      attempts: [success([])],
    });
    expect(held.runs[0]).toMatchObject({ status: "retained", published: 1 });
    expect(held.records).toHaveLength(1);
    const after = mergeEventRecords({
      curated: [],
      previous,
      attempts: [{ ...success([]), attemptedAt: "2026-10-02T12:00:00.000Z" }],
    });
    expect(after.records).toHaveLength(0);
  });

  it("stamps records a feed read, keeps the last read on retained ones, and leaves curated rows unstamped", () => {
    const earlier = "2026-09-24T12:00:00.000Z";
    const read = mergeEventRecords({
      curated: [
        {
          ...event("curated", "2026-10-03"),
          feedId: null,
          sourceUrl: "https://example.com/curated",
        },
      ],
      previous: [],
      attempts: [success([event("fresh", "2026-10-01")])],
    });
    expect(
      Object.fromEntries(
        read.records.map((record) => [record.id, record.sourceCheckedAt]),
      ),
    ).toEqual({ curated: undefined, fresh: attemptedAt });

    const retained = mergeEventRecords({
      curated: [],
      previous: [{ ...event("old", "2026-10-01"), sourceCheckedAt: earlier }],
      attempts: [
        {
          feed,
          attemptedAt,
          outcome: { ok: false as const, error: "timeout" },
        },
      ],
    });
    expect(retained.records.map((record) => record.sourceCheckedAt)).toEqual([
      earlier,
    ]);
  });
});
