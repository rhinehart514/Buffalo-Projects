import { describe, expect, it } from "vitest";

import {
  addDays,
  buffaloEpoch,
  calendarDay,
  localWallMinutes,
  formatClock,
  thanksgivingDay,
  weekStart,
} from "./buffaloDate";

describe("Buffalo calendar arithmetic", () => {
  it("uses the local calendar day and Monday week across UTC midnight", () => {
    expect(calendarDay(new Date("2026-10-19T02:00:00Z"))).toBe("2026-10-18");
    expect(weekStart("2026-10-18")).toBe("2026-10-12");
    expect(weekStart("2026-10-19")).toBe("2026-10-19");
    expect(weekStart("2027-01-01")).toBe("2026-12-28");
  });

  it("advances calendar days across DST, leap days and year boundaries", () => {
    expect(addDays("2026-10-26", 7)).toBe("2026-11-02");
    expect(addDays("2026-03-02", 7)).toBe("2026-03-09");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2028-02-29", 1)).toBe("2028-03-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
  });

  it("rejects impossible calendar days, fractional day counts and invalid clocks", () => {
    expect(() => calendarDay(new Date("invalid"))).toThrow(RangeError);
    expect(() => addDays("2026-02-30", 1)).toThrow(RangeError);
    expect(() => addDays("2026-11-05", 0.5)).toThrow(RangeError);
    expect(() => weekStart("11/05/2026")).toThrow(RangeError);
  });

  it("converts the same evening wall time with the offset on each side of DST", () => {
    expect(new Date(buffaloEpoch("2026-03-07", "18:00")).toISOString()).toBe(
      "2026-03-07T23:00:00.000Z",
    );
    expect(new Date(buffaloEpoch("2026-03-08", "18:00")).toISOString()).toBe(
      "2026-03-08T22:00:00.000Z",
    );
    expect(new Date(buffaloEpoch("2026-10-31", "18:00")).toISOString()).toBe(
      "2026-10-31T22:00:00.000Z",
    );
    expect(new Date(buffaloEpoch("2026-11-01", "18:00")).toISOString()).toBe(
      "2026-11-01T23:00:00.000Z",
    );
  });

  it("keeps repeated fall-back wall times and the Buffalo midnight boundary", () => {
    expect(localWallMinutes(new Date("2026-11-01T05:30:00Z"))).toBe(90);
    expect(localWallMinutes(new Date("2026-11-01T06:30:00Z"))).toBe(90);
    expect(calendarDay(new Date("2026-11-01T03:59:59Z"))).toBe("2026-10-31");
    expect(calendarDay(new Date("2026-11-01T04:00:00Z"))).toBe("2026-11-01");
  });

  it("reads evening wall-clock minutes across daylight saving", () => {
    expect(localWallMinutes(new Date("2026-10-19T22:30:00.000Z"))).toBe(
      18 * 60 + 30,
    );
    expect(localWallMinutes(new Date("2026-12-01T23:00:00.000Z"))).toBe(
      18 * 60,
    );
  });

  it("labels whole hours, minutes, noon and midnight for the public schedule", () => {
    expect(formatClock(18 * 60, "6 pm")).toBe("6 pm");
    expect(formatClock(17 * 60 + 30, "6 pm")).toBe("5:30 pm");
    expect(formatClock(9 * 60 + 5, "6 pm")).toBe("9:05 am");
    expect(formatClock(12 * 60, "6 pm")).toBe("12 pm");
    expect(formatClock(0, "6 pm")).toBe("12 am");
    expect(formatClock(18 * 60, "6:00 PM")).toBe("6:00 PM");
    expect(formatClock(18 * 60 + 5, "6 PM")).toBe("6:05 PM");
  });

  it("computes Thanksgiving as the fourth Thursday", () => {
    expect(thanksgivingDay(2026)).toBe("2026-11-26");
    expect(thanksgivingDay(2027)).toBe("2027-11-25");
    expect(thanksgivingDay(2029)).toBe("2029-11-22");
  });
});
