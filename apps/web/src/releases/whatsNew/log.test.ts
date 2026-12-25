import { describe, expect, it } from "vitest";

import { newSince, shipLog, sinceLabel } from "./log";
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

  it("shows what shipped since the day you last looked", () => {
    const log = shipLog("2026-12-24", releases);
    expect(newSince(log, "2026-12-22").map((e) => e.key)).toEqual([
      "2026-12-24:d",
    ]);
    expect(newSince(log, null)).toHaveLength(4);
    expect(sinceLabel("2026-12-11", "2026-12-16")).toBe("Friday");
    expect(sinceLabel("2026-12-01", "2026-12-16")).toBe("Dec 1");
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
