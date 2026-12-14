import { describe, expect, it } from "vitest";

import {
  MEASURE_DAYS,
  projectMeasures,
  projectsReallyWorkedOn,
  projectsReallyWorkedOnByWeek,
  type MeasureEvent,
} from "./measures";

// 11:30pm in Buffalo on Sunday, December 14, 2026 (EST, UTC-5).
const NOW = new Date("2026-12-15T04:30:00Z");
/** An event `daysAgo` Buffalo days before NOW, at a Buffalo hour. */
function at(
  daysAgo: number,
  hour = 12,
  kind: MeasureEvent["kind"] = "commit",
): MeasureEvent {
  const instant = Date.UTC(2026, 11, 14 - daysAgo, hour + 5);
  return { kind, at: new Date(instant).toISOString() };
}

describe("projectMeasures", () => {
  it("counts a day once however much evidence lands on it", () => {
    const m = projectMeasures([at(0), at(0, 13), at(0, 14), at(2)], NOW);
    expect(m.days).toHaveLength(MEASURE_DAYS);
    expect(m.days.at(-1)).toBe(1);
    expect(m.days.at(-3)).toBe(1);
    expect(m.daysWorked).toBe(2);
    expect(m.weekDays.at(-1)).toBe(2);
  });

  it("uses Buffalo days: 11pm in Buffalo is still that day though it is tomorrow in UTC", () => {
    const m = projectMeasures([at(1, 23)], NOW);
    expect(m.days.at(-2)).toBe(1);
    expect(m.days.at(-1)).toBe(0);
  });

  it("ignores evidence outside the window or in the future", () => {
    const m = projectMeasures(
      [
        at(MEASURE_DAYS),
        { kind: "commit", at: "2027-01-01T00:00:00Z" },
        { kind: "commit", at: "not a date" },
      ],
      NOW,
    );
    expect(m.daysWorked).toBe(0);
    expect(m.longestQuiet).toBeNull();
    expect(m.busiestHour).toBeNull();
  });

  it("says nothing about pace below five active days in 28, then compares this week to the 4-week average", () => {
    expect(
      projectMeasures([at(0), at(1), at(2), at(3)], NOW).pace.at(-1),
    ).toBeNull();
    // 4 days this week, 8 days over 28 (2 a week): twice the usual pace.
    const m = projectMeasures(
      [at(0), at(1), at(2), at(3), at(10), at(12), at(20), at(22)],
      NOW,
    );
    expect(m.pace.at(-1)).toBe(2);
    expect(m.pace.slice(0, 27).every((p) => p === null)).toBe(true);
  });

  it("measures quiet stretches from the first evidence, and marks one still going", () => {
    const m = projectMeasures([at(30), at(25), at(20)], NOW);
    expect(m.quiet).toEqual([
      { start: MEASURE_DAYS - 30, days: 4, open: false },
      { start: MEASURE_DAYS - 25, days: 4, open: false },
      { start: MEASURE_DAYS - 20, days: 20, open: true },
    ]);
    expect(m.longestQuiet).toBe(20);
  });

  it("splits what happened into made, went live and sold, by day", () => {
    const m = projectMeasures(
      [at(0), at(0, 15, "deploy"), at(1, 12, "release"), at(2, 12, "order")],
      NOW,
    );
    expect(m.happened.at(-1)).toEqual({ made: 3, live: 2, sold: 1 });
    expect(m.wentLive).toBeCloseTo(2 / 3);
  });

  it("has no went-live share for a project that never deployed or released", () => {
    expect(projectMeasures([at(0)], NOW).wentLive).toBeNull();
  });

  it("groups evidence under 90 minutes apart into one sitting", () => {
    const m = projectMeasures([at(0, 9), at(0, 10), at(0, 14)], NOW);
    expect(m.sessions.at(-1)).toBe(2);
    // 60 + 15 and 0 + 15 minutes: the median is 45.
    expect(m.sessionMinutes.at(-1)).toBe(45);
  });

  it("maps when work happens in Buffalo time, with the busiest hour and the late-night share", () => {
    const m = projectMeasures([at(0, 16), at(1, 16), at(2, 23)], NOW);
    expect(m.busiestHour).toBe(16);
    expect(m.lateShare).toBeCloseTo(1 / 3);
    // NOW is a Sunday, the last row.
    expect(m.when[6]![16]).toBe(1);
  });
});

describe("projectsReallyWorkedOn", () => {
  it("is 1 for one project with all the days and n for n equal projects", () => {
    expect(projectsReallyWorkedOn([10, 0, 0])).toBe(1);
    expect(projectsReallyWorkedOn([3, 3, 3, 3])).toBeCloseTo(4);
    expect(projectsReallyWorkedOn([0, 0])).toBeNull();
  });

  it("reads week by week", () => {
    const a = projectMeasures([at(0), at(1)], NOW);
    const b = projectMeasures([at(0), at(1)], NOW);
    const weeks = projectsReallyWorkedOnByWeek([a, b]);
    expect(weeks).toHaveLength(12);
    expect(weeks.at(-1)).toBeCloseTo(2);
    expect(weeks[0]).toBeNull();
  });
});
