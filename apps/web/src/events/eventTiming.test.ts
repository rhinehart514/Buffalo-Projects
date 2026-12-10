import { describe, expect, it } from "vitest";

import {
  eventOccurrenceDates,
  localEventTimes,
  parseLocalEventTiming,
} from "./eventTiming";

describe("parseLocalEventTiming", () => {
  it("extracts a same-day Buffalo-local time range", () => {
    expect(
      parseLocalEventTiming("2026-08-20 11:30 AM to 1:30 PM", "2026-08-20"),
    ).toEqual({
      startDate: "2026-08-20",
      endDate: "2026-08-20",
      startMinutes: 690,
      endMinutes: 810,
    });
  });

  it("preserves a multi-day dated time range", () => {
    expect(
      parseLocalEventTiming(
        "2026-08-21 7:00 PM to 2026-08-30 7:00 PM",
        "2026-08-21",
      ),
    ).toEqual({
      startDate: "2026-08-21",
      endDate: "2026-08-30",
      startMinutes: 1140,
      endMinutes: 1140,
    });
  });

  it("uses the next occurrence when one source row contains several dates", () => {
    expect(
      parseLocalEventTiming(
        "2026-05-13; 2026-09-16; 2026-11-04 at 5:30 PM",
        "2026-09-16",
      ),
    ).toMatchObject({
      startDate: "2026-09-16",
      endDate: "2026-09-16",
      startMinutes: 1050,
    });
  });

  it("keeps a dated event without a published time", () => {
    expect(
      parseLocalEventTiming("2026-10-05 to 2026-10-09", "2026-10-05"),
    ).toEqual({
      startDate: "2026-10-05",
      endDate: "2026-10-09",
      startMinutes: null,
      endMinutes: null,
    });
  });

  it("distinguishes a continuous range from a list of sessions", () => {
    expect(eventOccurrenceDates("2026-10-05 to 2026-10-09")).toEqual([
      "2026-10-05",
    ]);
    expect(eventOccurrenceDates("2026-05-13; 2026-09-16; 2026-11-04")).toEqual([
      "2026-05-13",
      "2026-09-16",
      "2026-11-04",
    ]);
  });
});

describe("localEventTimes", () => {
  const times = (text: string, date: string | null = null) =>
    localEventTimes(parseLocalEventTiming(text, date), text);

  it("gives a stated start and end in Buffalo time with the offset", () => {
    expect(times("2026-12-12 6:00 PM to 8:30 PM")).toEqual({
      start: "2026-12-12T18:00:00-05:00",
      end: "2026-12-12T20:30:00-05:00",
      timeZone: "America/New_York",
    });
    expect(times("2026-07-04 7 PM").start).toBe("2026-07-04T19:00:00-04:00");
  });

  it("never invents an end the host did not state", () => {
    expect(times("2026-12-12 6 PM").end).toBeNull();
  });

  it("keeps a date alone when no time was stated", () => {
    expect(times("2026-12-12")).toEqual({
      start: "2026-12-12",
      end: null,
      timeZone: "America/New_York",
    });
    expect(times("2026-12-12 to 2026-12-14").end).toBe("2026-12-14");
  });
});
