import { describe, expect, it } from "vitest";

import {
  eventTimePresentation,
  groupEventResults,
  matchesEventTimeScope,
} from "./eventPresentation";
import type { PublicMapItem } from "./types";

function event(
  id: string,
  startDate: string,
  startMinutes: number,
  endMinutes: number,
): PublicMapItem {
  return {
    id,
    kind: "event",
    title: id,
    organization: "Hosted by Buffalo",
    summary: "A local event.",
    locationLabel: "Buffalo",
    facts: [`${startDate} 5:00 PM to 6:00 PM`, "Buffalo"],
    sourceName: "Buffalo",
    sourceUrl: "https://example.com",
    detailPath: `/events/${id}`,
    image: null,
    markerImage: null,
    date: startDate,
    eventTiming: {
      startDate,
      endDate: startDate,
      startMinutes,
      endMinutes,
    },
    freshnessLabel: "Host-published event",
    geometry: null,
  };
}

const now = new Date("2026-08-18T20:22:00Z");

describe("eventTimePresentation", () => {
  it("marks an event in the next two hours as starting soon", () => {
    expect(
      eventTimePresentation(event("soon", "2026-08-18", 17 * 60, 18 * 60), now),
    ).toMatchObject({
      state: "soon",
      exactLabel: "Today · 5 PM",
      relativeLabel: "in 38 min",
      markerLabel: "5 PM · in 38 min",
    });
  });

  it("marks a live event without alarm language", () => {
    expect(
      eventTimePresentation(event("live", "2026-08-18", 16 * 60, 17 * 60), now),
    ).toMatchObject({
      state: "happening",
      relativeLabel: "Happening now",
      markerLabel: "Happening now",
    });
  });

  it("does not claim that an event without a published time is happening now", () => {
    const dateOnly = event("date-only", "2026-08-18", 0, 24 * 60);
    dateOnly.eventTiming = {
      startDate: "2026-08-18",
      endDate: "2026-08-18",
      startMinutes: null,
      endMinutes: null,
    };

    expect(eventTimePresentation(dateOnly, now)).toMatchObject({
      state: "later-today",
      exactLabel: "Today",
      relativeLabel: null,
    });
    expect(matchesEventTimeScope(dateOnly, "now", now)).toBe(false);
  });
});

describe("multi-week runs", () => {
  // now = Tue 2026-08-18 4:22 PM Buffalo
  function run(endDate: string, startDate = "2026-08-14"): PublicMapItem {
    const item = event("run", startDate, 19 * 60 + 30, 16 * 60);
    item.eventTiming = {
      startDate,
      endDate,
      startMinutes: 19 * 60 + 30,
      endMinutes: 16 * 60,
    };
    return item;
  }

  it("is never happening now, and says how long it runs", () => {
    const item = run("2026-09-13");
    expect(eventTimePresentation(item, now)).toMatchObject({
      state: "week",
      exactLabel: "Runs through Sun, Sep 13",
      relativeLabel: null,
    });
    expect(matchesEventTimeScope(item, "now", now)).toBe(false);
    expect(matchesEventTimeScope(item, "week", now)).toBe(true);
    expect(matchesEventTimeScope(item, "upcoming", now)).toBe(true);
  });

  it("still treats a weekend-length event under way as happening now", () => {
    const item = run("2026-08-20", "2026-08-17");
    expect(eventTimePresentation(item, now).state).toBe("happening");
  });
});

describe("event time scopes and groups", () => {
  const live = event("live", "2026-08-18", 16 * 60, 17 * 60);
  const soon = event("soon", "2026-08-18", 17 * 60, 18 * 60);
  const tomorrow = event("tomorrow", "2026-08-19", 9 * 60, 10 * 60);

  it("filters Now, Today, and This week from the same timing source", () => {
    expect(matchesEventTimeScope(live, "now", now)).toBe(true);
    expect(matchesEventTimeScope(soon, "now", now)).toBe(false);
    expect(matchesEventTimeScope(soon, "today", now)).toBe(true);
    expect(matchesEventTimeScope(tomorrow, "today", now)).toBe(false);
    expect(matchesEventTimeScope(tomorrow, "week", now)).toBe(true);
  });

  it("orders groups by immediacy", () => {
    expect(
      groupEventResults([tomorrow, soon, live], now).map(
        (group) => group.label,
      ),
    ).toEqual(["Happening now", "Starting soon", "Tomorrow"]);
  });

  it("orders within a time group by builder fit on request, by start time by default", () => {
    const early = {
      ...event("early", "2026-08-25", 9 * 60, 10 * 60),
      builderFit: 0.4,
    };
    const late = {
      ...event("late", "2026-08-25", 18 * 60, 19 * 60),
      builderFit: 2.9,
    };
    const unscored = event("unscored", "2026-08-25", 12 * 60, 13 * 60);
    const titles = (order?: "soonest" | "builder-fit") =>
      groupEventResults([late, unscored, early], now, order).flatMap((group) =>
        group.items.map((item) => item.title),
      );

    expect(titles()).toEqual(["early", "unscored", "late"]);
    expect(titles("builder-fit")).toEqual(["late", "early", "unscored"]);
  });
});
