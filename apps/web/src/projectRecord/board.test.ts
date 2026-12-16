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
    sinceEvidence: 2,
    reports: { progress: true, live: true, saved: false },
    connected: ["repo"],
    measures: { days: empty(28) as (0 | 1)[], pace: [1, 0.8] },
    health: {
      score: 40,
      urgent: [],
      parts: [
        { label: "Shipping", expected: true, score: 70 },
        { label: "Usage", expected: true, score: 10 },
        { label: "Revenue", expected: false, score: 0 },
      ],
    },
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

  it("counts down to quiet and stops at zero", () => {
    expect(boardCells(reading({ sinceEvidence: 11 })).toQuiet).toBe(3);
    expect(boardCells(reading({ sinceEvidence: 20 })).toQuiet).toBe(0);
    expect(
      boardCells(
        reading({ reports: { progress: false, live: false, saved: false } }),
      ).toQuiet,
    ).toBeNull();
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

  it("says health as a state from what it found, and names the weakest part", () => {
    expect(boardCells(reading()).health).toEqual({
      state: "on-track",
      weakest: "Usage",
      score: 40,
    });
    expect(
      boardCells(
        reading({
          health: { ...reading().health, urgent: [{ why: "slowing" }] },
        }),
      ).health.state,
    ).toBe("at-risk");
    expect(
      boardCells(
        reading({
          health: { ...reading().health, urgent: [{ why: "quiet" }] },
        }),
      ).health.state,
    ).toBe("off-track");
    expect(
      boardCells(reading({ health: { score: null, urgent: [], parts: [] } }))
        .health.state,
    ).toBe("unscored");
  });
});
