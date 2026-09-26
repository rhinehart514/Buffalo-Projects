import { describe, expect, it } from "vitest";

import { cadenceBucket } from "./shared";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

import type { EventSourceRecord } from "@/data/buffalo-events";

function room(overrides: Partial<EventSourceRecord>): EventSourceRecord {
  return {
    id: "event",
    name: "Event",
    eventFamily: "Event",
    type: "meetup",
    ecosystemGroup: "technical-community-room",
    status: "upcoming",
    dateOrCadence: "2026-08-12",
    host: "Host",
    venue: "Buffalo",
    audience: "builders",
    priority: "P1",
    sourceUrl: "https://example.com/event",
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: "2026-08-12",
    isRecurring: false,
    ...overrides,
  };
}

describe("cadenceBucket", () => {
  it("keeps a dated future instance in the month calendar", () => {
    expect(cadenceBucket(room({}), "2026-08-05")).toBe("upcoming");
  });

  it("keeps an active recurring room in the recurring band", () => {
    expect(
      cadenceBucket(
        room({
          status: "active recurring",
          dateOrCadence: "Weekly",
          startDate: null,
          isRecurring: true,
        }),
        "2026-08-05",
      ),
    ).toBe("recurring");
  });

  it("does not publish stale rooms as recurring", () => {
    expect(
      cadenceBucket(
        room({
          status: "stale",
          dateOrCadence: "No upcoming date published",
          startDate: null,
          isRecurring: false,
        }),
        "2026-08-05",
      ),
    ).toBe("past");
  });

  it("does not treat a stale row's audit date as an event date", () => {
    expect(
      cadenceBucket(
        room({
          status: "stale",
          dateOrCadence: "No upcoming event published as of 2026-08-05",
          startDate: "2026-08-05",
          isRecurring: false,
        }),
        "2026-08-05",
      ),
    ).toBe("past");
  });

  it("does not turn undated placeholders into recurring events", () => {
    expect(
      cadenceBucket(
        room({
          status: "planning",
          dateOrCadence: "Fall 2026",
          startDate: null,
          isRecurring: false,
        }),
        "2026-08-05",
      ),
    ).toBe("past");
  });
});

describe("todayIso", () => {
  it("uses Buffalo's calendar day instead of the visitor's local timezone", () => {
    expect(todayIso(new Date("2026-08-06T02:00:00Z"))).toBe("2026-08-05");
    expect(todayIso(new Date("2026-01-06T04:30:00Z"))).toBe("2026-01-05");
  });
});

describe("formatBuffaloDate", () => {
  it("keeps date-only and zone-less local dates on their written day", () => {
    expect(formatBuffaloDate("2026-10-15")).toBe("October 15, 2026");
    expect(formatBuffaloDate("2026-10-15T01:00:00")).toBe("October 15, 2026");
  });
});
