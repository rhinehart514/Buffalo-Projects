import { todayIso } from "@/time/buffaloDate";
import { describe, expect, it } from "vitest";

import { buildPublishedEventsSnapshot } from "./pipeline";
import { eventUpcomingDate, findPublicEvent } from "./publicIndex";
import { PublishedEventsSnapshotSchema } from "./schema";

import {
  EVENTS_SOURCE_GENERATED_AT,
  EVENT_SOURCE_RECORDS,
} from "./bundledEvents";
import { bundledEventContext, bundledEvents } from "@/test/publishedReads";

describe("public events index", () => {
  it("satisfies the published events contract", () => {
    const { snapshot } = bundledEventContext();
    expect(PublishedEventsSnapshotSchema.parse(snapshot)).toEqual(snapshot);
  });

  it("publishes only events with a verified upcoming occurrence", () => {
    const today = todayIso();
    const ids = bundledEvents().map((event) => event.id);

    expect(bundledEvents().length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    expect(
      bundledEvents().every(
        (event) => eventUpcomingDate(event, today) !== null,
      ),
    ).toBe(true);
    expect(
      ids.every((id) => findPublicEvent(id, bundledEventContext()) !== null),
    ).toBe(true);
    expect(
      bundledEvents().every((event) => !/archive/i.test(event.status)),
    ).toBe(true);
  });

  it("does not keep recurring records alive without a future date", () => {
    expect(
      bundledEvents().some(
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
    // Only Infosec 716's meetups form the series; a happy hour stands apart.
    const infosec = events.filter(
      (event) =>
        event.id.startsWith("infosec-716-") && /\bmeetup\b/i.test(event.name),
    );

    expect(recurring).toBeDefined();
    expect(dated).toBeDefined();
    expect(recurring!.seriesId).toBe(dated!.seriesId);
    expect(infosec.length).toBeGreaterThan(1);
    expect(new Set(infosec.map((event) => event.seriesId)).size).toBe(1);
    expect(eventUpcomingDate(recurring!, "2026-08-17")).toBe("2026-09-16");
  });
});
