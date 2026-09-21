import { describe, expect, it } from "vitest";

import { normalizeEventRecord } from "./pipeline";
import {
  eventSeriesKey,
  eventUpcomingDate,
  findPublicEvent,
  PUBLIC_EVENTS,
} from "./publicIndex";

import type { EventSourceRecord } from "@/data/buffalo-events";

const seriesFixture: EventSourceRecord = {
  id: "fixture-wnyva-series",
  name: "Company Presentation Forums",
  eventFamily: "WNY Venture Association",
  type: "community",
  status: "scheduled",
  dateOrCadence: "2026-09-16 and 2026-10-21",
  host: "WNY Venture Association",
  venue: "Fixture workshop",
  audience: "Builders",
  sourceUrl: "https://example.org/fixture-forums",
  imagePath: null,
  imageAlt: null,
  imageSourceUrl: null,
  startDate: "2026-09-16",
  isRecurring: true,
};

describe("public events index", () => {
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
    // Series behavior uses fixed source fixtures, not an expired live listing.
    const checkedAt = "2026-08-17T12:00:00.000Z";
    const recurring = normalizeEventRecord(seriesFixture, checkedAt);
    const dated = normalizeEventRecord({
      ...seriesFixture,
      id: "fixture-wnyva-dated",
      dateOrCadence: "2026-09-16",
      isRecurring: false,
    }, checkedAt);
    const infosec = ["2026-09-16", "2026-10-21"].map((date) =>
      normalizeEventRecord({
        ...seriesFixture,
        id: `fixture-infosec-${date}`,
        name: "Infosec 716 Meetup",
        eventFamily: "Infosec 716",
        host: "Infosec 716",
        dateOrCadence: date,
        startDate: date,
        isRecurring: false,
      }, checkedAt),
    );

    expect(eventSeriesKey(recurring)).toBe(eventSeriesKey(dated));
    expect(new Set(infosec.map(eventSeriesKey)).size).toBe(1);
    expect(eventUpcomingDate(recurring, "2026-08-17")).toBe("2026-09-16");
    expect(eventUpcomingDate(dated, "2026-09-17")).toBeNull();
    expect(eventUpcomingDate(recurring, "2026-09-17")).toBe("2026-10-21");
  });
});
