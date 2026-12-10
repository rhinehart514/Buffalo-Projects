import { describe, expect, it } from "vitest";

import { organizationEventTimes } from "./publicReader";

const event = (dateOrCadence: string, occurrenceDates: string[]) => ({
  recordType: "events.event" as const,
  recordId: "event:fixture",
  name: "Fixture night",
  href: "/events/fixture",
  occurrenceDates,
  dateOrCadence,
  venueLabel: null,
  sourceId: "source:fixture",
  sourceUrl: null,
  observedAt: "2026-12-01T12:00:00.000Z",
});

describe("organizationEventTimes", () => {
  it("starts at the stated Buffalo time, not midnight UTC", () => {
    expect(
      organizationEventTimes(
        event("2026-12-12 6:00 PM to 8:00 PM", ["2026-12-12"]),
        "2026-12-10",
      ),
    ).toEqual({
      startsAt: "2026-12-12T18:00:00-05:00",
      start: "2026-12-12T18:00:00-05:00",
      end: "2026-12-12T20:00:00-05:00",
    });
  });

  it("keeps a date-only event on its Buffalo day", () => {
    expect(
      organizationEventTimes(event("2026-12-12", ["2026-12-12"]), "2026-12-10"),
    ).toEqual({
      startsAt: "2026-12-12T00:00:00-05:00",
      start: "2026-12-12",
      end: null,
    });
  });

  it("uses the next occurrence, not the first one listed", () => {
    expect(
      organizationEventTimes(
        event("2026-12-01, 2026-12-15 7 PM", ["2026-12-01", "2026-12-15"]),
        "2026-12-10",
      ).start,
    ).toBe("2026-12-15T19:00:00-05:00");
  });
});
