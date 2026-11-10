import { describe, expect, it } from "vitest";

import {
  calendarMarks,
  commitTone,
  skylineMarks,
  stackMarks,
  unitMarks,
} from "./markGeometry";

function squares(path: string): number {
  return path.split("M").length - 1;
}

describe("commitTone", () => {
  it("steps up at 1, 10 and 30 commits", () => {
    expect([0, 1, 9, 10, 29, 30, 298].map(commitTone)).toEqual([
      0, 1, 1, 2, 2, 3, 3,
    ]);
  });
});

describe("stackMarks", () => {
  const options = {
    width: 280,
    cell: 6,
    gap: 2,
    columnsPerDay: 2,
    weekGap: 16,
    latestDays: 7,
  };

  it("draws one square per commit and splits out the latest days", () => {
    const series = [...Array<number>(21).fill(1), ...Array<number>(7).fill(2)];
    const marks = stackMarks(series, options);
    expect(squares(marks.earlier)).toBe(21);
    expect(squares(marks.latest)).toBe(14);
    expect(squares(marks.baseline)).toBe(28);
  });

  it("is as tall as its busiest day and never collapses when empty", () => {
    const busy = stackMarks([0, 5, 0], { ...options, weekGap: 0 });
    const empty = stackMarks([0, 0, 0], { ...options, weekGap: 0 });
    // Five commits, two per row: three rows of 6 with 2 between, plus the baseline.
    expect(busy.height).toBe(27.5);
    expect(empty.height).toBe(11.5);
    expect(empty.earlier).toBe("");
  });
});

describe("calendarMarks", () => {
  it("places every day in the tone its count earns", () => {
    const marks = calendarMarks([0, 1, 10, 30, 0, 2, 11], 216);
    expect(marks.tones.map(squares)).toEqual([2, 2, 2, 1]);
  });

  it("adds a row per week", () => {
    const week = calendarMarks(Array<number>(7).fill(0), 216);
    const month = calendarMarks(Array<number>(28).fill(0), 216);
    expect(month.height).toBeCloseTo(week.height * 4 + 12, 0);
  });
});

describe("skylineMarks", () => {
  it("rounds a partial square up so a single commit still shows", () => {
    const marks = skylineMarks([0, 1, 10, 25], {
      width: 400,
      perSquare: 10,
      rowPitch: 4,
      latestDays: 1,
    });
    expect(squares(marks.earlier)).toBe(2);
    expect(squares(marks.latest)).toBe(3);
  });
});

describe("unitMarks", () => {
  it("splits one square for a fractional fill", () => {
    const marks = unitMarks(100, 8.5, { width: 792, columns: 25, gap: 6 });
    expect(squares(marks.filled)).toBe(9);
    expect(squares(marks.empty)).toBe(92);
  });

  it("clamps a fill beyond the total", () => {
    const marks = unitMarks(6, 9, { width: 120, columns: 6, gap: 4 });
    expect(squares(marks.filled)).toBe(6);
    expect(marks.empty).toBe("");
  });
});
