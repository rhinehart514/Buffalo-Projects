import { describe, expect, it } from "vitest";

import {
  countLine,
  doorCalendar,
  doorName,
  nextDoorLine,
  seasonDoors,
  tagKicker,
  tagSubline,
  todaysDoor,
  weeklyDoors,
} from "./season";

describe("season doors", () => {
  it("draws 16 doors, opens only live days and lights tonight's", () => {
    const doors = seasonDoors("2026-12-19");
    expect(doors).toHaveLength(16);
    expect(doors.map((door) => door.number).slice(0, 3)).toEqual([18, 19, 20]);
    expect(doors.at(-1)).toMatchObject({
      number: 5,
      day: null,
      state: "sealed",
    });
    expect(
      doors.filter((door) => door.state === "open").map((door) => door.number),
    ).toEqual([18]);
    expect(doors.find((door) => door.number === 19)?.state).toBe("tonight");
    expect(countLine(doors)).toBe("Dec 18 – Jan 5 · 1 open, 15 to go");
  });

  it("names days with their real weekday", () => {
    const doors = seasonDoors("2026-12-19");
    const [first] = doors;
    expect(first?.weekday).toBe("Fri");
    expect(doorName(todaysDoor(doors, "2026-12-19"))).toBe("Day 2, Sat Dec 19");
    expect(first && tagKicker(first)).toBe(
      "Door 18 · Day 1 · Friday, December 18",
    );
    const sixteen = doors[1];
    expect(sixteen && nextDoorLine(sixteen, "2026-12-19")).toBe(
      "Next door: Sat 19, opens tonight",
    );
  });

  it("before Day 1 nothing is open; from Jan 5 the last door is", () => {
    expect(
      seasonDoors("2026-12-17").some((door) => door.state === "open"),
    ).toBe(false);
    expect(seasonDoors("2027-01-05").at(-1)?.state).toBe("open");
  });

  it("says the tag's count in words", () => {
    expect(tagSubline(8)).toBe(
      "Eight things went live. Each has one thing to press.",
    );
    expect(tagSubline(1)).toBe(
      "One thing went live. It has one thing to press.",
    );
  });

  it("writes an all-day event for a door and nothing for other dates", () => {
    const ics = doorCalendar("2026-12-20", new Date("2026-12-16T12:00:00Z"));
    expect(ics).toContain("DTSTART;VALUE=DATE:20261220");
    expect(ics).toContain("DTEND;VALUE=DATE:20261221");
    expect(ics).toContain("SUMMARY:Buffalo Projects: Door 20 opens");
    expect(ics).toContain("/releases?door=20");
    expect(doorCalendar("2026-12-02")).toBeNull();
  });

  it("starts the weekly doors at the newest open week", () => {
    expect(weeklyDoors("2027-01-05").map((week) => week.label)).toEqual([
      "Jan 5",
      "Jan 12",
      "Jan 19",
      "Jan 26",
      "Feb 2",
      "Feb 9",
      "Feb 16",
    ]);
    expect(weeklyDoors("2027-01-13")[0]?.label).toBe("Jan 12");
  });
});
