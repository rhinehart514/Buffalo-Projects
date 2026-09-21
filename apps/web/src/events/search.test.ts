import { describe, expect, it } from "vitest";

import {
  buffaloCalendarDate, getPublicEvent, isCalendarDate,
  listPublicEventSources, searchPublicEvents,
  type EventSearchCatalog, type SearchableEvent,
} from "./search";

const now = new Date("2026-10-14T02:00:00Z");
const reviewedAt = "2026-09-21T12:00:00Z";
const event: SearchableEvent = {
  id: "fixture", name: "Build night", eventFamily: "Making", status: "scheduled",
  dateOrCadence: "2026-10-13 and 2026-10-20", host: "Fixture organizer",
  venue: "Workshop", audience: "Builders", sourceUrl: "https://example.org/event",
  checkedAt: reviewedAt, occurrenceDates: ["2026-10-20", "2026-10-13", "2026-10-13"],
  isRecurring: true,
};
function catalog(events: readonly SearchableEvent[] = [event]): EventSearchCatalog {
  return { generatedAt: reviewedAt, events, sourceRuns: [] };
}

describe("source-backed Event search", () => {
  it("uses Buffalo dates, distinct occurrences and historical review evidence", () => {
    expect(buffaloCalendarDate(now)).toBe("2026-10-13");
    const result = searchPublicEvents(catalog(), {}, now);
    expect(result.events[0]?.dates).toEqual(["2026-10-13", "2026-10-20"]);
    expect(result.coverage).toMatchObject({ snapshotReviewedAt: reviewedAt, liveRevalidated: false });
    expect(getPublicEvent(catalog(), "fixture", now).event?.id).toBe("fixture");
    expect(getPublicEvent(catalog(), "missing", now).event).toBeNull();
  });
  it("validates dates and clocks", () => {
    expect(isCalendarDate("2028-02-29")).toBe(true);
    expect(isCalendarDate("2026-02-30")).toBe(false);
    expect(isCalendarDate("Tuesday")).toBe(false);
    expect(() => buffaloCalendarDate(new Date("invalid"))).toThrow();
    expect(() => searchPublicEvents(catalog(), { from: "bad" }, now)).toThrow();
    expect(() => searchPublicEvents(catalog(), { from: "2026-10-20", through: "2026-10-13" }, now)).toThrow();
    expect(() => searchPublicEvents({ ...catalog(), generatedAt: "bad" }, {}, now)).toThrow();
  });
  it.each(["canceled", "cancelled", "postponed", "archived", "closed", "inactive", "stale", "past"])("excludes %s", (status) => {
    expect(searchPublicEvents(catalog([{ ...event, status }]), {}, now).events).toEqual([]);
  });
  it.each(["file:///tmp/private", "javascript:alert(1)", "bad-url", "https://user:pass@example.org"])("excludes unsafe source %s", (sourceUrl) => {
    expect(searchPublicEvents(catalog([{ ...event, sourceUrl }]), {}, now).events).toEqual([]);
  });
  it("honors inclusive ranges, case-insensitive words, and empty matches", () => {
    expect(searchPublicEvents(catalog(), { from: "2026-10-20", through: "2026-10-20", query: "BUILD workshop" }, now).events[0]?.dates).toEqual(["2026-10-20"]);
    expect(searchPublicEvents(catalog(), { from: "2026-09-01" }, now).dateWindow.from).toBe("2026-10-13");
    expect(searchPublicEvents(catalog(), { through: "2026-10-12" }, now).events).toEqual([]);
    expect(searchPublicEvents(catalog(), { query: "absent" }, now).events).toEqual([]);
    expect(searchPublicEvents(catalog([{ ...event, occurrenceDates: ["bad", "2026-02-30"] }]), {}, now).events).toEqual([]);
  });
  it("sorts stably and bounds result counts", () => {
    const events = [
      { ...event, id: "late", occurrenceDates: ["2026-10-20"] },
      { ...event, id: "b" }, { ...event, id: "a" }, { ...event, id: "c", name: "Z" },
    ];
    const result = searchPublicEvents(catalog(events), { limit: 2 }, now);
    expect(result.events.map((item) => item.id)).toEqual(["a", "b"]);
    expect(result.pagination).toMatchObject({ totalMatching: 4, returned: 2, truncated: true });
    for (const limit of [0, 51, 1.5]) {
      expect(() => searchPublicEvents(catalog(), { limit }, now)).toThrow();
    }
  });
  it("does not return unapproved source fields", () => {
    const withPrivateFields = { ...event, ownerEmail: "private@example.org" };
    expect(JSON.stringify(searchPublicEvents(catalog([withPrivateFields]), {}, now))).not.toContain("private@example.org");
    const sourceRuns: EventSearchCatalog["sourceRuns"] = [{
      sourceId: "fixture-source", organization: "Fixture", collector: "curated-event-records",
      status: "failed", attemptedAt: reviewedAt, lastSuccessfulAt: null,
      observed: 0, published: 0, previous: 0, reason: "Invalid record",
    }];
    const result = listPublicEventSources({ ...catalog(), sourceRuns }, now);
    expect(result.sources[0]?.status).toBe("failed");
    expect(result.coverage.liveRevalidated).toBe(false);
  });
});
