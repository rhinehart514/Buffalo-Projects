import { describe, expect, it } from "vitest";

import { buildPublishedEventsSnapshot } from "./pipeline";
import type { EventSourceRecord } from "./schema";
import { sameEventDates } from "./agentEvents";
import { searchEvents, type EventSearchQuery } from "./search";

function record(
  overrides: Partial<EventSourceRecord> & Pick<EventSourceRecord, "id">,
): EventSourceRecord {
  return {
    name: "Event",
    eventFamily: "Buffalo Game Space",
    type: "game developer meetup",
    status: "upcoming",
    dateOrCadence: "2026-10-08",
    host: "Buffalo Game Space",
    venue: "Buffalo Game Space",
    audience: "game developers",
    sourceUrl: `https://www.meetup.com/buffalogamespace/events/${overrides.id}/`,
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: null,
    isRecurring: false,
    feedId: "meetup-buffalogamespace",
    ...overrides,
  };
}

const EVENTS = buildPublishedEventsSnapshot(
  [
    record({ id: "b-jam", name: "Game Jam", dateOrCadence: "2026-10-08" }),
    record({
      id: "a-night",
      name: "AI Art Night",
      dateOrCadence: "2026-10-08",
    }),
    record({
      id: "trail",
      name: "Trailblazers Retail Breakfast",
      dateOrCadence: "2026-10-09",
    }),
    record({
      id: "monthly",
      name: "Monthly Playtest",
      dateOrCadence: "2026-10-01, 2026-11-05, 2026-12-03",
      isRecurring: true,
    }),
  ],
  { generatedAt: "2026-09-25T12:00:00.000Z", today: "2026-09-25" },
).events;

function query(overrides: Partial<EventSearchQuery> = {}): EventSearchQuery {
  return {
    text: null,
    from: "2026-09-25",
    to: null,
    host: null,
    type: null,
    offset: 0,
    limit: 10,
    ...overrides,
  };
}

describe("searchEvents", () => {
  it("orders by the first occurrence in the window, then name", () => {
    const result = searchEvents(EVENTS, query({ from: "2026-10-02" }));

    expect(
      result.matches.map((match) => [match.event.id, match.nextDate]),
    ).toEqual([
      ["a-night", "2026-10-08"],
      ["b-jam", "2026-10-08"],
      ["trail", "2026-10-09"],
      ["monthly", "2026-11-05"],
    ]);
  });

  it("treats both window bounds as inclusive", () => {
    const result = searchEvents(
      EVENTS,
      query({ from: "2026-12-03", to: "2026-12-03" }),
    );

    expect(result.matches.map((match) => match.event.id)).toEqual(["monthly"]);
  });

  it("matches query words at word starts, ignoring case and punctuation", () => {
    const ids = (text: string) =>
      searchEvents(EVENTS, query({ text })).matches.map(
        (match) => match.event.id,
      );

    expect(ids("AI")).toEqual(["a-night"]);
    expect(ids("  game   JAM ")).toEqual(["b-jam"]);
    expect(ids("play")).toEqual(["monthly"]);
    expect(ids("trail breakfast")).toEqual(["trail"]);
    expect(ids("blazers")).toEqual([]);
  });

  it("reports the next page offset only when more matches remain", () => {
    const first = searchEvents(EVENTS, query({ limit: 2 }));
    const last = searchEvents(EVENTS, query({ offset: 2, limit: 2 }));

    expect(first).toMatchObject({ totalMatching: 4, nextOffset: 2 });
    expect(last).toMatchObject({ totalMatching: 4, nextOffset: null });
    expect(last.matches).toHaveLength(2);
  });

  it("matches any requested topic by the rules the topic pages use", () => {
    const ids = (topics: string[]) =>
      searchEvents(EVENTS, query({ topics })).matches.map(
        ({ event }) => event.id,
      );

    // The fixtures are game developer meetups: tech and meetups, never music.
    expect(ids(["tech"]).sort()).toEqual([
      "a-night",
      "b-jam",
      "monthly",
      "trail",
    ]);
    expect(ids(["music", "tech"])).toHaveLength(4);
    expect(ids(["music"])).toEqual([]);
    expect(searchEvents(EVENTS, query({ topics: [] })).totalMatching).toBe(4);
  });

  it("gives a weekly event listed once per date all its dates, and no other event's", () => {
    const weekly = buildPublishedEventsSnapshot(
      [
        record({
          id: "coffee-1",
          name: "Open Coffee",
          dateOrCadence: "2026-10-05",
        }),
        record({
          id: "coffee-2",
          name: "Open Coffee",
          dateOrCadence: "2026-10-12",
        }),
        record({ id: "jam", name: "Game Jam", dateOrCadence: "2026-10-08" }),
      ],
      { generatedAt: "2026-09-25T12:00:00.000Z", today: "2026-09-25" },
    ).events;
    const dates = sameEventDates(weekly, "2026-09-25");
    const coffee = weekly.find(({ id }) => id === "coffee-1")!;
    const jam = weekly.find(({ id }) => id === "jam")!;

    expect(coffee.seriesId).toBe(jam.seriesId);
    expect([...dates.values()]).toContainEqual(["2026-10-05", "2026-10-12"]);
    expect([...dates.values()]).toContainEqual(["2026-10-08"]);
  });
});
