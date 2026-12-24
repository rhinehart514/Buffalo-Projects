import { describe, expect, it } from "vitest";

import { repliedIn, SEND_LABEL } from "./feedback";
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
  { date: "2026-12-14", day: 1, items: [item("a")] },
  { date: "2026-12-15", day: 2, items: [item("b", "/funding"), item("c")] },
  { date: "2026-12-17", day: 3, items: [item("d")] },
];

describe("the ship log", () => {
  it("never shows a release before its day", () => {
    const log = shipLog("2026-12-16", releases);
    expect(log.map((entry) => entry.key)).toEqual([
      "2026-12-15:b",
      "2026-12-15:c",
      "2026-12-14:a",
    ]);
    expect(log[0]?.area).toBe("FUNDING");
  });

  it("counts days shipped in a row from the log, not a made-up number", () => {
    const log = shipLog("2026-12-16", releases);
    expect(shippedStreak(log, "2026-12-16")).toEqual({
      days: 2,
      since: "2026-12-14",
      changes: 3,
      shippedToday: false,
    });
    expect(shippedStreak(log, "2026-12-15").shippedToday).toBe(true);
    expect(shippedStreak(log, "2026-12-18").days).toBe(0);
    expect(missedDays(log, "2026-12-18")).toBe(2);
  });

  it("steps over a weekend, so Friday then Monday is two days, none missed", () => {
    const run: Release[] = [
      { date: "2026-12-18", day: 1, items: [item("a")] },
      { date: "2026-12-21", day: 2, items: [item("b")] },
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

  it("shows what shipped since the day you last looked", () => {
    const log = shipLog("2026-12-17", releases);
    expect(newSince(log, "2026-12-15").map((e) => e.key)).toEqual([
      "2026-12-17:d",
    ]);
    expect(newSince(log, null)).toHaveLength(4);
    expect(sinceLabel("2026-12-11", "2026-12-16")).toBe("Friday");
    expect(sinceLabel("2026-12-01", "2026-12-16")).toBe("Dec 1");
  });

  it("lays one square per day, today's week last", () => {
    const weeks = streakWeeks(shipLog("2026-12-16", releases), "2026-12-16", 2);
    expect(weeks).toHaveLength(2);
    const days = weeks.flat();
    expect(days.find((d) => d.date === "2026-12-15")?.level).toBe(2);
    expect(days.find((d) => d.date === "2026-12-19")?.future).toBe(true);
  });
});

describe("feedback words", () => {
  it("names the send button after the chosen tile", () => {
    expect(SEND_LABEL.idea).toBe("Send idea");
    expect(SEND_LABEL.broken).toBe("Send report");
  });

  it("says how long the reply took", () => {
    expect(
      repliedIn({
        id: "n",
        kind: "idea",
        text: "t",
        sentAt: "2026-12-15T10:00:00Z",
        reply: { text: "Yes", by: "Jacob", at: "2026-12-16T05:00:00Z" },
      }),
    ).toBe("replied in 19 hours");
  });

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
