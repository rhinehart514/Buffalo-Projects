import { describe, expect, it } from "vitest";

import {
  localEventTimes,
  parseLocalEventTiming,
  readEventSchedule,
  stretchBetween,
  type StatedTime,
  writeEventWords,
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
    expect(readEventSchedule("2026-10-05 to 2026-10-09").dates).toEqual([
      "2026-10-05",
    ]);
    expect(
      readEventSchedule("2026-05-13; 2026-09-16; 2026-11-04").dates,
    ).toEqual(["2026-05-13", "2026-09-16", "2026-11-04"]);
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

describe("the words a record keeps", () => {
  const times: readonly [string, StatedTime][] = [
    [
      "2026-10-13",
      {
        startDate: "2026-10-13",
        startMinutes: null,
        endDate: null,
        endMinutes: null,
      },
    ],
    [
      "2026-10-23 to 2026-10-25",
      {
        startDate: "2026-10-23",
        startMinutes: null,
        endDate: "2026-10-25",
        endMinutes: null,
      },
    ],
    [
      "2026-10-13 6:00 PM",
      {
        startDate: "2026-10-13",
        startMinutes: 1080,
        endDate: null,
        endMinutes: null,
      },
    ],
    [
      "2026-10-13 11:30 AM to 12:00 AM",
      {
        startDate: "2026-10-13",
        startMinutes: 690,
        endDate: null,
        endMinutes: 0,
      },
    ],
    [
      "2026-10-23 7:00 PM to 2026-10-25 7:05 AM",
      {
        startDate: "2026-10-23",
        startMinutes: 1140,
        endDate: "2026-10-25",
        endMinutes: 425,
      },
    ],
  ];

  it.each(times)("writes %s and reads the same time back", (words, time) => {
    expect(writeEventWords(time)).toBe(words);
    expect(readEventSchedule(words)).toMatchObject({
      dates: [time.startDate],
      lastDate: time.endDate,
      startMinutes: time.startMinutes,
      endMinutes: time.endMinutes,
    });
  });

  it("keeps no second date for a late night, and one for a second day", () => {
    const start = new Date("2026-10-23T23:00:00Z");
    expect(
      writeEventWords(stretchBetween(start, new Date("2026-10-24T05:00:00Z"))),
    ).toBe("2026-10-23 7:00 PM to 1:00 AM");
    expect(
      writeEventWords(stretchBetween(start, new Date("2026-10-24T23:00:00Z"))),
    ).toBe("2026-10-23 7:00 PM to 2026-10-24 7:00 PM");
  });

  it("reads a cadence as the host wrote it, with no date", () => {
    expect(readEventSchedule("First Tuesday monthly, 6 PM")).toMatchObject({
      dates: [],
      startMinutes: 1080,
      endMinutes: null,
      opensWithDate: false,
    });
  });
});
