import { describe, expect, it } from "vitest";

import { eventPageDescriptors } from "./pageDescriptors";
import type { PublishedEvent } from "./schema";

import type { FirstSeenEntries } from "@/changes/firstSeen";
import { bundledEvents } from "@/test/publishedReads";

const base = bundledEvents()[0]!;
const today = "2026-10-21";
const READ = "2026-10-20T12:00:00.000Z";
const SEEN = "2026-10-05T08:00:00.000Z";

const meetup = (id: string, date: string): PublishedEvent => ({
  ...base,
  id,
  name: `Meetup ${id}`,
  type: "developer meetup",
  relevance: undefined,
  dateOrCadence: `${date} 6:00 PM to 8:00 PM`,
  startDate: date,
  occurrenceDates: [date],
  rangeEndDate: null,
  venue: "Tri-Main Center, 2495 Main Street",
  host: "Example Host",
  audience: "Buffalo professionals",
  checkedAt: READ,
});
const events = [
  meetup("a", "2026-10-22"),
  meetup("b", "2026-10-27"),
  meetup("c", "2026-11-03"),
];
const seenAt = (firstSeenAt: string) => ({ firstSeenAt, removedAt: null });
const topicPage = (firstSeen: FirstSeenEntries) =>
  eventPageDescriptors({ events, records: [], today, firstSeen }).find(
    (page) => page.path === "/events/topic/tech",
  );

describe("eventPageDescriptors", () => {
  it("dates a list page by its newest listing's first appearance, not the daily read", () => {
    const later = "2026-10-12T08:00:00.000Z";
    expect(
      topicPage({
        a: seenAt(SEEN),
        b: seenAt(later),
        c: seenAt(SEEN),
      })?.lastModified,
    ).toBe(later);
  });

  it("uses the source read for a listing with no recorded first appearance", () => {
    expect(topicPage({ a: seenAt(SEEN), b: seenAt(SEEN) })?.lastModified).toBe(
      READ,
    );
  });

  it("dates a series page the same way", () => {
    const night = (date: string): PublishedEvent => ({
      ...meetup(`trivia-night-${date}`, date),
      name: "Trivia Night",
      type: "trivia",
    });
    const nights = ["2026-10-22", "2026-10-29", "2026-11-05"].map(night);
    const [first, second, third] = nights.map((event) => event.id);
    const page = eventPageDescriptors({
      events: nights,
      records: [],
      today,
      firstSeen: {
        [first!]: seenAt(SEEN),
        [second!]: seenAt("2026-10-12T08:00:00.000Z"),
        [third!]: seenAt(SEEN),
      },
    }).find((entry) => entry.path.startsWith("/events/series/"));
    expect(page?.lastModified).toBe("2026-10-12T08:00:00.000Z");
  });
});
