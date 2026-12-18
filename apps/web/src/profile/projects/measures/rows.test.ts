import { describe, expect, it } from "vitest";

import {
  arrangeRows,
  bareRows,
  changedKeys,
  foldLabel,
  shownName,
  sinceWord,
} from "./rows";
import type { RowReading } from "./rows";

// Only what the row rules read.
const reading = (
  sinceEvidence: number | null,
  progressArrived = 0,
  progress = true,
  checkedAt: string | null = "2026-12-14T06:00:00Z",
  pace: number | null = 1,
): RowReading => ({
  sinceEvidence,
  checkedAt,
  quiet: sinceEvidence !== null && sinceEvidence >= 14,
  arrived: progressArrived
    ? {
        since: "2026-12-12T12:00:00Z",
        progress: progressArrived,
        live: 0,
        saved: 0,
        latest: "2026-12-14T10:00:00Z",
      }
    : null,
  reports: { progress, live: false, saved: true },
  measures: { weekDays: [sinceEvidence === 1 ? 2 : 0], pace: [pace] },
});

const rows = [
  { id: "a", name: "Alpha" },
  { id: "b", name: "Bravo" },
  { id: "c", name: "Charlie" },
  { id: "d", name: "Delta" },
  { id: "e", name: "Echo" },
];
const read = {
  a: reading(1),
  b: reading(80),
  c: reading(0, {
    progress: true,
    live: false,
    saved: false,
    latest: "2026-12-14T10:00:00Z",
  }),
  d: reading(68),
  e: reading(null, 0, false),
};

describe("arrangeRows", () => {
  it("raises what arrived and folds two or more quiet rows, quietest last", () => {
    const { shown, folded } = arrangeRows(rows, read, { kind: "all" });
    expect(shown.map((r) => r.id)).toEqual(["c", "a", "e"]);
    expect(folded.map((r) => r.id)).toEqual(["d", "b"]);
    expect(foldLabel(folded, read)).toBe("2 quiet · 68 to 80 days");
  });

  it("puts what needs the person before what is going as usual", () => {
    const usual = { id: "u", name: "Usual" };
    const slow = { id: "s", name: "Slow" };
    const nearly = { id: "n", name: "Nearly" };
    const { shown } = arrangeRows(
      [usual, slow, nearly],
      {
        u: reading(1),
        s: reading(1, 0, true, "2026-12-14T06:00:00Z", 0.4),
        n: reading(10),
      },
      { kind: "all" },
    );
    expect(shown.map((r) => r.id)).toEqual(["s", "n", "u"]);
  });

  it("never folds a project with no source that reports progress", () => {
    const { folded } = arrangeRows(rows, read, { kind: "all" });
    expect(folded.map((r) => r.id)).not.toContain("e");
  });

  it("folds a project read with nothing in twelve weeks, last", () => {
    const withNone = { ...read, e: reading(null) };
    const { folded } = arrangeRows(rows, withNone, { kind: "all" });
    expect(folded.map((r) => r.id)).toEqual(["d", "b", "e"]);
    expect(foldLabel(folded, withNone)).toBe("3 quiet · 68+ days");
  });

  it("names a fold read with nothing in twelve weeks in weeks", () => {
    const none = { b: reading(null), d: reading(null) };
    const { folded } = arrangeRows(rows, none, { kind: "all" });
    expect(foldLabel(folded, none)).toBe("2 quiet · 12+ weeks");
  });

  it("keeps a project up until its source is first read", () => {
    const unread = { ...read, e: reading(null, 0, true, null) };
    const { folded } = arrangeRows(rows, unread, { kind: "all" });
    expect(folded.map((r) => r.id)).not.toContain("e");
  });

  it("narrows to quiet rows without folding them", () => {
    const { shown, folded } = arrangeRows(rows, read, {
      kind: "quiet",
      days: 30,
    });
    expect(shown.map((r) => r.id).sort()).toEqual(["b", "d"]);
    expect(folded).toEqual([]);
  });
});

it("narrows to moving rows", () => {
  const { shown } = arrangeRows(rows, read, { kind: "moving" });
  expect(shown.map((r) => r.id)).toEqual(["a"]);
});

describe("changedKeys", () => {
  it("marks the progress cells when progress arrived", () => {
    expect([...changedKeys(read.c)].sort()).toEqual(
      ["health", "days", "pace", "quiet", "sessions", "when"].sort(),
    );
    expect(changedKeys(read.a).size).toBe(0);
  });
});

describe("sinceWord", () => {
  const now = new Date("2026-12-14T18:00:00Z");
  it("says the time today, the weekday this week, else the date", () => {
    expect(sinceWord("2026-12-14T14:40:00Z", now)).toBe("since 9:40 AM");
    expect(sinceWord("2026-12-12T14:40:00Z", now)).toBe("since Sat");
    expect(sinceWord("2026-12-03T14:40:00Z", now)).toBe("since Dec 3");
  });
});

describe("bareRows and shownName", () => {
  it("folds projects with no source only when there are two or more", () => {
    const none = { connected: [] };
    const repo = { connected: ["repo" as const] };
    expect(bareRows(rows.slice(0, 3), { a: none, b: repo, c: none })).toEqual([
      rows[0],
      rows[2],
    ]);
    expect(bareRows(rows.slice(0, 2), { a: none, b: repo })).toEqual([]);
    // One not read yet is not known to be bare.
    expect(bareRows(rows.slice(0, 2), { a: none })).toEqual([]);
  });

  it("reads a project named by its repository's address as the repository", () => {
    expect(shownName("github.com/ada/koda")).toBe("koda");
    expect(shownName("https://github.com/ada/koda/")).toBe("koda");
    expect(shownName("Koda")).toBe("Koda");
    expect(shownName("koda.com")).toBe("koda.com");
  });
});
