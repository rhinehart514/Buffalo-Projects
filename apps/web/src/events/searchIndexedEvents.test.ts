import { describe, expect, it } from "vitest";

import {
  eventUpcomingDate,
  getPublicEvents,
  getSearchIndexedEvents,
  isSearchIndexedEvent,
} from "./publicIndex";

const today = "2026-10-23";

describe("isSearchIndexedEvent", () => {
  const upcoming = getPublicEvents(today).filter((event) =>
    eventUpcomingDate(event, today),
  );
  const indexed = getSearchIndexedEvents(today);

  it("indexes one occurrence per host and title", () => {
    const keys = indexed.map(
      (event) =>
        `${event.host.trim().toLowerCase()}|${event.name.trim().toLowerCase()}`,
    );
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("keeps every distinct upcoming program", () => {
    const programs = new Set(
      upcoming.map(
        (event) =>
          `${event.host.trim().toLowerCase()}|${event.name.trim().toLowerCase()}`,
      ),
    );
    expect(indexed).toHaveLength(programs.size);
  });

  it("picks the earliest upcoming occurrence of a repeated program", () => {
    for (const event of indexed) {
      const date = eventUpcomingDate(event, today)!;
      const earlier = upcoming.filter(
        (other) =>
          other.host.trim().toLowerCase() === event.host.trim().toLowerCase() &&
          other.name.trim().toLowerCase() === event.name.trim().toLowerCase() &&
          eventUpcomingDate(other, today)! < date,
      );
      expect(earlier).toEqual([]);
    }
  });

  it("never indexes a past event", () => {
    const past = getPublicEvents(today).find(
      (event) => eventUpcomingDate(event, today) === null,
    );
    if (past) {
      expect(isSearchIndexedEvent(past, today)).toBe(false);
    }
  });
});
