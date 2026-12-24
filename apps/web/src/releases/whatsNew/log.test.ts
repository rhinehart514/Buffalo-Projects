import { describe, expect, it } from "vitest";

import {
  missedDays,
  newSince,
  shipLog,
  shippedStreak,
  sinceLabel,
  streakWeeks,
} from "./log";
import { readSeen, seenKey, writeSeen } from "./store";

import type { Release } from "@/releases/releases";

const item = (id: string, href = "/projects") => ({
  id,
  title: `Title ${id}`,
  says: "Says.",
  agents: "Agents.",
  links: [{ label: "Open", href }],
  prs: [],
});
const releases: Release[] = [
  { date: "2026-12-21", items: [item("a")] },
  { date: "2026-12-22", items: [item("b", "/funding"), item("c")] },
  { date: "2026-12-24", items: [item("d")] },
];

describe("the ship log", () => {
  it("never shows a release before its day", () => {
    const log = shipLog("2026-12-23", releases);
    expect(log.map((entry) => entry.key)).toEqual([
      "2026-12-22:b",
      "2026-12-22:c",
      "2026-12-21:a",
    ]);
    expect(log[0]?.area).toBe("FUNDING");
  });

  it("counts days shipped in a row from the log, not a made-up number", () => {
    const log = shipLog("2026-12-23", releases);
    expect(shippedStreak(log, "2026-12-23")).toEqual({
      days: 2,
      since: "2026-12-21",
      changes: 3,
      shippedToday: false,
    });
    expect(shippedStreak(log, "2026-12-22").shippedToday).toBe(true);
    expect(shippedStreak(log, "2026-12-25").days).toBe(0);
    expect(missedDays(log, "2026-12-25")).toBe(2);
  });

  it("steps over a weekend, so Friday then Monday is two days, none missed", () => {
    const run: Release[] = [
      { date: "2026-12-18", items: [item("a")] },
      { date: "2026-12-21", items: [item("b")] },
    ];
    const log = shipLog("2026-12-22", run);
    expect(shippedStreak(log, "2026-12-21")).toEqual({
      days: 2,
      since: "2026-12-18",
      changes: 2,
      shippedToday: true,
    });
    expect(shippedStreak(shipLog("2026-12-20", run), "2026-12-20").days).toBe(
      1,
    );
    expect(missedDays(log, "2026-12-22")).toBe(0);
  });

  it("counts no missed day after the run, and keeps later changes", () => {
    const later: Release[] = [
      ...releases,
      { date: "2027-03-02", items: [item("later")] },
    ];
    const log = shipLog("2027-03-08", later);
    expect(log[0]?.href).toBe("/changelog#2027-03-02-later");
    expect(missedDays(log, "2027-03-08")).toBe(
      missedDays(shipLog("2027-01-02", releases), "2027-01-02"),
    );
  });

  it("shows what shipped since the day you last looked", () => {
    const log = shipLog("2026-12-24", releases);
    expect(newSince(log, "2026-12-22").map((e) => e.key)).toEqual([
      "2026-12-24:d",
    ]);
    expect(newSince(log, null)).toHaveLength(4);
    expect(sinceLabel("2026-12-11", "2026-12-16")).toBe("Friday");
    expect(sinceLabel("2026-12-01", "2026-12-16")).toBe("Dec 1");
  });

  it("lays one square per day, today's week last", () => {
    const weeks = streakWeeks(shipLog("2026-12-23", releases), "2026-12-23", 2);
    expect(weeks).toHaveLength(2);
    const days = weeks.flat();
    expect(days.find((d) => d.date === "2026-12-22")?.level).toBe(2);
    expect(days.find((d) => d.date === "2026-12-26")?.future).toBe(true);
  });
});

describe("the last day seen", () => {
  it("remembers the last day seen per person", () => {
    const map = new Map<string, string>();
    const storage = {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => void map.set(key, value),
    };
    expect(readSeen("u1", storage)).toBeNull();
    writeSeen("u1", "2026-12-15", storage);
    expect(map.get(seenKey("u1"))).toBe("2026-12-15");
    expect(readSeen("u2", storage)).toBeNull();
  });
});
