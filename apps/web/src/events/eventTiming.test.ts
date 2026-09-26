import { describe, expect, it } from "vitest";

import { eventOccurrenceDates, parseLocalEventTiming } from "./eventTiming";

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
