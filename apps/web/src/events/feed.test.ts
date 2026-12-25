import { describe, expect, it } from "vitest";

import { eventsFeedItems, eventsFeedMeta } from "./feed";
import type { PublishedEvent } from "./schema";
import { findEventTopic } from "./topics";

import { jsonFeed } from "@/lib/feeds";
import { bundledEvents } from "@/test/publishedReads";

const base = bundledEvents()[0]!;
const today = "2026-12-21";

function event(
  id: string,
  dates: string[],
  over: Partial<PublishedEvent> = {},
): PublishedEvent {
  return {
    ...base,
    id,
    name: id,
    host: "Fixture Host",
    venue: "Fixture Hall",
    sourceUrl: `https://fixture.example/${id}`,
    checkedAt: "2026-12-20T10:00:00.000Z",
    dateOrCadence: `${dates[0]} 6:00 PM`,
    occurrenceDates: dates,
    rangeEndDate: null,
    admission: undefined,
    description: null,
    ...over,
  };
}

describe("events feed", () => {
  it("lists each upcoming event once, at its next date, soonest first", () => {
    const items = eventsFeedItems(
      [
        event("later", ["2027-01-08"]),
        event("over", ["2026-12-20"]),
        event("weekly", ["2026-12-15", "2026-12-22", "2026-12-29"]),
        event("also-later", ["2027-01-08"]),
      ],
      today,
    );
    // The date is in the id, so feed readers post a repeating event's next night.
    expect(items.map((item) => item.id)).toEqual([
      "event:weekly:2026-12-22",
      "event:also-later:2027-01-08",
      "event:later:2027-01-08",
    ]);
  });

  it("says when, where, who and the stated cost, and credits the organizer", () => {
    const [free, silent] = eventsFeedItems(
      [
        event("demo-night", ["2026-12-22"], {
          admission: "free",
          description: "Five demos.",
        }),
        event("no-price", ["2026-12-23"]),
      ],
      today,
    );
    expect(free).toMatchObject({
      url: "https://buffaloprojects.com/events/demo-night",
      sourceUrl: "https://fixture.example/demo-night",
      title: "demo-night: Tue, Dec 22, 6:00 PM",
      text: "Tue, Dec 22, 6:00 PM at Fixture Hall.\nHosted by Fixture Host.\nFree.\nFive demos.",
      dateModified: "2026-12-20T10:00:00.000Z",
    });
    expect(silent?.text).not.toMatch(/Free|Paid/u);
  });

  it("gives a topic's feed its own address, so subscribers stay on that topic", () => {
    const url = (topic: Parameters<typeof eventsFeedMeta>[0]) =>
      JSON.parse(jsonFeed(eventsFeedMeta(topic), [])).feed_url;
    expect(url(null)).toBe("https://buffaloprojects.com/events/feed.json");
    expect(url(findEventTopic("startups"))).toBe(
      "https://buffaloprojects.com/events/feed.json?topic=startups",
    );
  });
});
