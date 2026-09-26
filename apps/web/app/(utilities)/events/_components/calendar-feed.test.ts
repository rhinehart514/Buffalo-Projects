import { describe, expect, it } from "vitest";

import { buildCalendarFeed } from "./calendar-feed";

import {
  EVENTS_SOURCE_GENERATED_AT,
  EVENT_SOURCE_RECORDS,
} from "@/data/buffalo-events";
import { buildPublishedEventsSnapshot } from "@/events/pipeline";

describe("buildCalendarFeed", () => {
  const events = buildPublishedEventsSnapshot(EVENT_SOURCE_RECORDS, {
    generatedAt: EVENTS_SOURCE_GENERATED_AT,
    today: "2026-08-10",
  }).events;
  const feed = buildCalendarFeed(
    events,
    "2026-08-10",
    EVENTS_SOURCE_GENERATED_AT,
  );

  it("publishes every verified dated event and excludes undated rooms", () => {
    // The artifact refreshes daily, so derive the expectation from it.
    const dated = events.flatMap((event) =>
      event.occurrenceDates.filter((date) => date >= "2026-08-10"),
    );
    expect(dated.length).toBeGreaterThan(0);
    expect(feed.match(/BEGIN:VEVENT/g)).toHaveLength(dated.length);
    expect(feed).toContain("X-WR-CALNAME:Events in Buffalo");
    expect(feed).toContain("SUMMARY:9D Jam IIII (Virtual)");
    expect(feed).not.toContain("SUMMARY:TechBuffalo WNY Tech Communities");
  });

  it("preserves Buffalo-local times and host source details", () => {
    expect(feed).toContain("DTSTART;TZID=America/New_York:20260812T150000");
    expect(feed).toContain("DTEND;TZID=America/New_York:20260812T173000");
    expect(feed).toContain("DTSTART;TZID=America/New_York:20260821T190000");
    expect(feed).toContain("DTEND;TZID=America/New_York:20260830T190000");
    expect(feed).toContain("Hosted by TechBuffalo\\nSource:");
    expect(feed).toContain("URL:https://luma.com/techbu-m4b5");
  });

  it("uses the authoritative event snapshot timestamp", () => {
    const stamp = EVENTS_SOURCE_GENERATED_AT.replace(/[-:]/g, "").replace(
      /\.\d+/,
      "",
    );
    expect(feed).toContain(`DTSTAMP:${stamp}`);
    expect(feed).not.toContain("DTSTAMP:20260810T120000Z");
  });

  it("uses an exclusive end date for all-day multi-day events", () => {
    expect(feed).toContain("DTSTART;VALUE=DATE:20261005");
    expect(feed).toContain("DTEND;VALUE=DATE:20261010");
  });

  it("emits a separate VEVENT for each upcoming date in a series", () => {
    const series = events.find((event) => event.id === "wnyva-forums-2026");
    expect(series).toBeDefined();
    const septemberFeed = buildCalendarFeed(
      [series!],
      "2026-09-25",
      EVENTS_SOURCE_GENERATED_AT,
    );
    expect(septemberFeed.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(septemberFeed).toContain("DTSTART;VALUE=DATE:20261104");
    expect(septemberFeed).not.toContain("DTSTART;VALUE=DATE:20260513");
  });

  it("folds every content line to the iCalendar byte limit", () => {
    for (const line of feed.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
  });
});
