import { describe, expect, it } from "vitest";

import { cadence, newEvents } from "./newEvents";
import type { PublishedEvent } from "./schema";

import type { FirstSeenEntries } from "@/changes/firstSeen";
import { bundledEvents } from "@/test/publishedReads";

const base = bundledEvents()[0]!;
const today = "2026-12-21";
const asOf = "2026-12-21T10:00:00.000Z";
const THIS_WEEK = "2026-12-18T10:00:00.000Z";
const BEFORE = "2026-11-02T10:00:00.000Z";

function event(name: string, date: string): PublishedEvent {
  return {
    ...base,
    id: `${name.toLowerCase().replaceAll(" ", "-")}-${date}`,
    name,
    host: "Fixture Host",
    organization: { ...base.organization, id: "org-fixture" },
    type: "event",
    audience: "public",
    relevance: undefined,
    dateOrCadence: `${date} 6:00 PM`,
    occurrenceDates: [date],
    rangeEndDate: null,
    venue: "Fixture Hall",
  };
}

function list(
  events: readonly PublishedEvent[],
  seenAt: (event: PublishedEvent) => string,
) {
  const firstSeen: FirstSeenEntries = Object.fromEntries(
    events.map((each) => [
      each.id,
      { firstSeenAt: seenAt(each), removedAt: null },
    ]),
  );
  return newEvents({ events, today, past: [], firstSeen, asOf });
}

describe("newEvents", () => {
  it("lists a new weekly night once, beside a new single event", () => {
    const events = [
      ...["2027-01-01", "2027-01-08", "2027-01-15"].map((date) =>
        event("Bit Haven Hackerspace", date),
      ),
      event("Winter Concert", "2027-01-05"),
    ];
    expect(
      list(events, () => THIS_WEEK).map(({ name, when, forBuilders }) => [
        name,
        when,
        forBuilders,
      ]),
    ).toEqual([
      ["Bit Haven Hackerspace", "Weekly, next Jan 1", true],
      ["Winter Concert", "Tue, Jan 5", false],
    ]);
  });

  it("leaves out another date of a night already listed", () => {
    const events = [
      event("Trivia Night", "2026-12-28"),
      event("Trivia Night", "2027-01-04"),
    ];
    expect(
      list(events, (each) => (each.id.includes("2027") ? THIS_WEEK : BEFORE)),
    ).toEqual([]);
  });
});

describe("cadence", () => {
  it("names a rhythm only when three dates keep it", () => {
    expect(cadence(["2027-01-01", "2027-01-15", "2027-01-29"])).toBe(
      "Every two weeks",
    );
    expect(cadence(["2027-01-01", "2027-01-08"])).toBe("2 dates");
    expect(cadence(["2027-01-01", "2027-01-04", "2027-01-08"])).toBe("3 dates");
  });
});
