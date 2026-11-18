import { describe, expect, it } from "vitest";

import {
  advanceRecordLedger,
  implausibleRead,
  RETAIN_LEFT_DAYS,
} from "./ledger";

const DAY1 = "2026-11-01T12:00:00.000Z";
const DAY2 = "2026-11-02T12:00:00.000Z";
const DAY3 = "2026-11-03T12:00:00.000Z";

type Row = { id: string; status: string };

describe("the first-seen ledger", () => {
  it("dates a record by the first read that saw it", () => {
    const first = advanceRecordLedger<Row>(
      [],
      [{ id: "a", status: "Under Review" }],
      DAY1,
    );
    const second = advanceRecordLedger<Row>(
      first,
      [
        { id: "a", status: "Conditionally Approved" },
        { id: "b", status: "IntakeComplete" },
      ],
      DAY2,
    );
    expect(second).toEqual([
      {
        id: "a",
        // The source's current fields replace the old ones.
        status: "Conditionally Approved",
        ledger: { firstSeenAt: DAY1, lastSeenAt: DAY2, leftListAt: null },
      },
      {
        id: "b",
        status: "IntakeComplete",
        ledger: { firstSeenAt: DAY2, lastSeenAt: DAY2, leftListAt: null },
      },
    ]);
  });

  it("marks a record that leaves the list once, and keeps its first date if it returns", () => {
    const day1 = advanceRecordLedger<Row>([], [{ id: "a", status: "x" }], DAY1);
    const day2 = advanceRecordLedger<Row>(day1, [], DAY2);
    expect(day2[0]!.ledger).toEqual({
      firstSeenAt: DAY1,
      lastSeenAt: DAY1,
      leftListAt: DAY2,
    });
    // Still gone a day later: the date it left does not move.
    const day3 = advanceRecordLedger<Row>(day2, [], DAY3);
    expect(day3[0]!.ledger.leftListAt).toBe(DAY2);
    const back = advanceRecordLedger<Row>(
      day3,
      [{ id: "a", status: "x" }],
      DAY3,
    );
    expect(back[0]!.ledger).toEqual({
      firstSeenAt: DAY1,
      lastSeenAt: DAY3,
      leftListAt: null,
    });
  });

  it("is idempotent for the same read", () => {
    const once = advanceRecordLedger<Row>([], [{ id: "a", status: "x" }], DAY1);
    expect(
      advanceRecordLedger<Row>(once, [{ id: "a", status: "x" }], DAY1),
    ).toEqual(once);
  });

  it("forgets records that left long ago", () => {
    const left = advanceRecordLedger<Row>(
      advanceRecordLedger<Row>([], [{ id: "a", status: "x" }], DAY1),
      [],
      DAY2,
    );
    const later = new Date(
      Date.parse(DAY2) + (RETAIN_LEFT_DAYS + 1) * 86_400_000,
    ).toISOString();
    expect(advanceRecordLedger<Row>(left, [], later)).toEqual([]);
  });

  it("keeps one entry when the source lists a record twice", () => {
    const rows = [
      { id: "a", status: "x" },
      { id: "a", status: "y" },
    ];
    expect(advanceRecordLedger<Row>([], rows, DAY1)).toHaveLength(1);
  });
});

describe("holding an implausible read", () => {
  it("holds an empty read when records were listed", () => {
    expect(implausibleRead(150, 0)).toMatch(/no records/u);
  });

  it("holds a read that lost more than half the list", () => {
    expect(implausibleRead(150, 60)).toMatch(/under 50%/u);
  });

  it("lets ordinary day-to-day change through, and the first read", () => {
    expect(implausibleRead(150, 140)).toBeNull();
    expect(implausibleRead(0, 154)).toBeNull();
    expect(implausibleRead(10, 3)).toBeNull();
  });
});
