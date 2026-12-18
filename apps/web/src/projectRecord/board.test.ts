import { describe, expect, it } from "vitest";

import { boardCells, type BoardReading } from "./board";

const empty = (n: number) => Array.from({ length: n }, () => 0);

function reading(over: Partial<BoardReading> = {}): BoardReading {
  return {
    lanes: {
      made: empty(28),
      live: empty(28),
      checked: empty(28),
      used: empty(28),
      sold: empty(28),
    },
    reached: empty(28),
    reports: { progress: true, live: true, saved: false },
    connected: ["repo"],
    measures: { days: empty(28) as (0 | 1)[], pace: [1, 0.8] },
    ...over,
  };
}

describe("boardCells", () => {
  it("counts progress days since the last day anything went live", () => {
    const days = empty(28) as (0 | 1)[];
    const live = empty(28);
    live[20] = 1;
    days[19] = 1;
    days[21] = 1;
    days[25] = 1;
    const cells = boardCells(
      reading({
        measures: { days, pace: [1] },
        lanes: { ...reading().lanes, live },
      }),
    );
    expect(cells.unshipped).toBe(2);
  });

  it("counts every progress day when nothing ever went live", () => {
    const days = empty(28) as (0 | 1)[];
    days[3] = 1;
    days[9] = 1;
    expect(
      boardCells(reading({ measures: { days, pace: [1] } })).unshipped,
    ).toBe(2);
  });

  it("says nothing about unshipped work without a source that reports going live", () => {
    expect(
      boardCells(
        reading({ reports: { progress: true, live: false, saved: false } }),
      ).unshipped,
    ).toBeNull();
  });

  it("says how long ago anything went live", () => {
    const live = empty(28);
    live[20] = 1;
    expect(
      boardCells(reading({ lanes: { ...reading().lanes, live } })).sinceLive,
    ).toBe(7);
    expect(boardCells(reading()).sinceLive).toBeNull();
  });

  it("reads this week's pace", () => {
    expect(boardCells(reading()).pace).toBe(0.8);
  });

  it("counts people and sales only with their sources", () => {
    const reached = empty(28);
    reached[27] = 5;
    reached[15] = 3;
    expect(boardCells(reading({ reached })).reached).toBeNull();
    expect(
      boardCells(reading({ reached, connected: ["repo", "analytics"] }))
        .reached,
    ).toEqual({ week: 5, before: 3 });
    expect(boardCells(reading()).sold).toBeNull();
  });
});
