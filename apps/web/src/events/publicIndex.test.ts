import { describe, expect, it } from "vitest";

import { buildPublishedEventsSnapshot } from "./pipeline";
import {
  EVENTS_SNAPSHOT,
  eventSeriesKey,
  eventUpcomingDate,
  findPublicEvent,
  PUBLIC_EVENTS,
} from "./publicIndex";
import { PublishedEventsSnapshotSchema } from "./schema";

import {
  EVENTS_SOURCE_GENERATED_AT,
  EVENT_SOURCE_RECORDS,
} from "@/data/buffalo-events";

describe("public events index", () => {
  it("satisfies the published events contract", () => {
    expect(PublishedEventsSnapshotSchema.parse(EVENTS_SNAPSHOT)).toEqual(
      EVENTS_SNAPSHOT,
    );
  });

  it("publishes only events with a verified upcoming occurrence", () => {
    const today = new Date().toISOString().slice(0, 10);
    const ids = PUBLIC_EVENTS.map((event) => event.id);

    expect(PUBLIC_EVENTS.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    expect(
      PUBLIC_EVENTS.every((event) => eventUpcomingDate(event, today) !== null),
    ).toBe(true);
    expect(ids.every((id) => findPublicEvent(id) !== null)).toBe(true);
    expect(PUBLIC_EVENTS.every((event) => !/archive/i.test(event.status))).toBe(
      true,
    );
  });

  it("does not keep recurring records alive without a future date", () => {
    expect(
      PUBLIC_EVENTS.some(
        (event) => event.isRecurring && eventUpcomingDate(event) === null,
      ),
    ).toBe(false);
  });

  it("provides stable series identity and upcoming dates to the map", () => {
    const { events } = buildPublishedEventsSnapshot(EVENT_SOURCE_RECORDS, {
      generatedAt: EVENTS_SOURCE_GENERATED_AT,
      today: "2026-08-17",
    });
    const recurring = events.find((event) => event.id === "wnyva-forums-2026");
    const dated = events.find((event) => event.id === "wnyva-forum-20260916");
    const infosec = events.filter((event) =>
      event.id.startsWith("infosec-716-"),
    );

    expect(recurring).toBeDefined();
    expect(dated).toBeDefined();
    expect(eventSeriesKey(recurring!)).toBe(eventSeriesKey(dated!));
    expect(new Set(infosec.map(eventSeriesKey)).size).toBe(1);
    expect(eventUpcomingDate(recurring!, "2026-08-17")).toBe("2026-09-16");
  });
});
