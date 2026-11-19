import { describe, expect, it } from "vitest";

import {
  EVENT_FEEDS,
  EventFeedSchema,
  eventFeedRegistry,
  eventSourcePriority,
  type EventFeed,
} from "./feeds";
import { retainedRegistryRecords } from "./merge";
import type { EventSourceRecord } from "./schema";

const approved: EventFeed = {
  id: "source-abc123",
  organization: "Test Organizer",
  format: "jsonld",
  url: "https://org.example.org/events",
  allowedHosts: ["org.example.org"],
  scope: "wny-or-online",
  relevance: "all",
  defaults: { eventFamily: "Test Organizer", type: "", audience: "" },
};

// Retention keeps only upcoming events, so the fixture must stay in the future.
const UPCOMING_DATE = new Date(Date.now() + 30 * 24 * 60 * 60 * 1_000)
  .toISOString()
  .slice(0, 10);

function record(id: string, feedId: string | null): EventSourceRecord {
  return {
    id,
    name: id,
    eventFamily: "family",
    type: "",
    status: "upcoming",
    dateOrCadence: UPCOMING_DATE,
    host: "host",
    venue: "",
    audience: "",
    sourceUrl: "https://org.example.org/events",
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: UPCOMING_DATE,
    isRecurring: false,
    feedId,
  };
}

describe("event source registry", () => {
  it("holds reviewed code feeds to the same schema as approved sources", () => {
    for (const feed of EVENT_FEEDS) {
      expect(EventFeedSchema.parse(feed)).toEqual(feed);
    }
  });

  it("assigns unique priorities while preserving reviewed source order", () => {
    const priorities = EVENT_FEEDS.map((feed) => eventSourcePriority(feed.id));
    expect(priorities.every((priority) => priority !== undefined)).toBe(true);
    expect(new Set(priorities).size).toBe(EVENT_FEEDS.length);
    expect(priorities).toEqual([...priorities].sort((a, b) => a! - b!));
    expect(EVENT_FEEDS.slice(-15).map((feed) => feed.id)).toEqual([
      "tribe-buffalo-naval-park",
      "jsonld-town-ballroom",
      "squarespace-kavinoky",
      "squarespace-road-less-traveled",
      "tribe-squeaky-wheel",
      "meetup-serendipitylabssenecaone",
      "meetup-wnyybp",
      "luma-upstate-venture-connect",
      "luma-bootsector",
      "tribe-buffalo-place",
      "tribe-buffalo-jewish-federation",
      "tribe-lancaster-village",
      "tribe-clarence-chamber",
      "tribe-feedmore-wny",
      "tribe-wny-prism",
    ]);
  });

  it("appends approved sources and refuses one that reuses a code feed id", () => {
    const { feeds, rejected } = eventFeedRegistry([
      approved,
      { ...approved, id: "luma-43north" },
    ]);

    expect(feeds).toHaveLength(EVENT_FEEDS.length + 1);
    expect(feeds.at(-1)).toBe(approved);
    expect(feeds.find((feed) => feed.id === "luma-43north")?.url).toContain(
      "api.lu.ma",
    );
    expect(rejected).toEqual([
      "luma-43north: id is already used by another source",
    ]);
  });

  it("keeps registry-made records when the registry cannot be read", () => {
    const previous = [
      record("csv-row", null),
      record("admin-event", null),
      record("luma-event", "luma-43north"),
      record("approved-event", "source-abc123"),
      record("republished", "source-abc123"),
    ];

    expect(
      retainedRegistryRecords({
        previous,
        published: [record("republished", "source-abc123")],
        csvIds: new Set(["csv-row"]),
        codeFeedIds: new Set(EVENT_FEEDS.map((feed) => feed.id)),
      }).map((item) => item.id),
    ).toEqual(["admin-event", "approved-event"]);
  });
});
