import { describe, expect, it } from "vitest";

import {
  composeFigures,
  composeReach,
  composeTracks,
  TRACK_REACH_DAYS,
} from "./dashboardModel";

import { openDoors } from "@/doors/open";
import { applyMove, openExchange } from "@/exchanges/core";

const NOW = Date.parse("2026-11-24T15:00:00Z");
const at = (day: number) => new Date(Date.UTC(2026, 10, day, 15));

const agreement = (payWithinDays: number) =>
  applyMove(
    applyMove(
      openExchange(
        {
          kind: "agreement",
          subject: "Booking page for the shop",
          with: { kind: "person", name: "Dana Reyes" },
          terms: {
            work: "A booking page.",
            amountCents: 150_000,
            payWithinDays,
          },
          sent: true,
        },
        "g1",
        at(8),
      ),
      { did: "signed" },
      "link",
      at(10),
    ),
    { did: "delivered" },
    "owner",
    at(14),
  );

const doors = openDoors({
  wants: ["clients"],
  held: new Set(["countyVendorList"]),
  todayIso: "2026-11-24",
});

describe("composeReach", () => {
  it("draws only doors with a dollar ceiling, smallest first, and says what each needs", () => {
    const rungs = composeReach(doors);
    expect(rungs.map((rung) => [rung.who, rung.ready])).toEqual([
      ["Erie County", true],
      ["University at Buffalo", false],
      ["State agencies", false],
      ["State agencies, certified", false],
    ]);
    expect(rungs[1]).toMatchObject({
      missing: "Needs a state vendor ID, a tax form, an insurance certificate",
      source: "UB Purchasing, read Nov 10",
    });
  });
});

describe("composeTracks", () => {
  it("puts each move on its day, today in the middle, and the due date ahead", () => {
    const { tracks, todayIndex } = composeTracks([agreement(20)], NOW);
    const days = tracks[0]?.days ?? [];
    expect(todayIndex).toBe(TRACK_REACH_DAYS);
    expect(days).toHaveLength(TRACK_REACH_DAYS * 2 + 1);
    expect(days[todayIndex - 16]).toBe("you");
    expect(days[todayIndex - 14]).toBe("them");
    expect(days[todayIndex - 10]).toBe("you");
    expect(days[todayIndex + 10]).toBe("due");
    expect(tracks[0]).toMatchObject({ figure: "$1,500", state: "their move" });
  });

  it("fills the days since the due date once payment is late, and hands the move back", () => {
    const { tracks, todayIndex } = composeTracks([agreement(5)], NOW);
    const days = tracks[0]?.days ?? [];
    expect(days.slice(todayIndex - 5, todayIndex)).toEqual(
      Array(5).fill("late"),
    );
    expect(tracks[0]?.state).toBe("your move");
  });
});

describe("composeFigures", () => {
  it("counts what is open, owed and waiting, and how many papers are held", () => {
    const figures = composeFigures({
      doors,
      exchanges: [agreement(20)],
      papers: [
        { kind: "taxForm", name: "Tax form", what: "", held: true },
        {
          kind: "insurance",
          name: "Insurance certificate",
          what: "",
          held: false,
        },
      ],
      holding: 3,
      broken: 0,
      nowMs: NOW,
    });
    expect(
      figures.map(({ caption, value, sub }) => [caption, value, sub]),
    ).toEqual([
      ["Open to you", "5", "2 ready now"],
      ["Owed to you", "$1,500", "Due Dec 4"],
      ["Waiting on them", "1", undefined],
      ["Papers held", "1 of 2", undefined],
    ]);
  });

  it("says a payment is late rather than naming a date that has passed", () => {
    const [, owed] = composeFigures({
      doors: [],
      exchanges: [agreement(5)],
      papers: [],
      holding: 0,
      broken: 0,
      nowMs: NOW,
    });
    expect(owed).toMatchObject({ value: "$1,500", sub: "1 late" });
  });
});
