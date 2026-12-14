import type { RecordEvent, RecordSource } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { MEASURE_DAYS } from "./measures";
import { readingsFrom } from "./readings";

// 11:30pm in Buffalo on Sunday, December 14, 2026.
const NOW = new Date("2026-12-15T04:30:00Z");

const repo: RecordSource = {
  id: "s1",
  projectId: "p1",
  kind: "repo",
  key: "repo:github.com/ada/koda",
  label: "ada/koda",
  url: "https://github.com/ada/koda",
  countsPublicly: true,
  attachedBy: { kind: "person", id: "ada" },
  attachedAt: "2026-09-01T00:00:00.000Z",
};

let n = 0;
function event(
  daysAgo: number,
  kind: RecordEvent["kind"] = "commit",
  by: "source" | "person" = "source",
  data: RecordEvent["data"] = null,
): RecordEvent {
  n += 1;
  return {
    id: `e${n}`,
    projectId: "p1",
    kind,
    title: "Something",
    body: null,
    at: new Date(Date.UTC(2026, 11, 14 - daysAgo, 17)).toISOString(),
    recordedAt: NOW.toISOString(),
    actor:
      by === "source"
        ? { kind: "source", sourceId: "s1", adapter: "github" }
        : { kind: "person", id: "ada" },
    holderId: null,
    sourceId: "s1",
    url: null,
    data,
    contentHash: "0".repeat(64),
    supersedeKey: null,
    loopId: null,
    expiresAt: null,
    published: false,
  };
}

describe("readingsFrom", () => {
  it("counts only what a connected source wrote itself, never what a person typed naming it", () => {
    const r = readingsFrom(
      [repo],
      [event(0), event(1, "measure", "person"), event(2, "deploy")],
      NOW,
    );
    expect(r.measures.daysWorked).toBe(2);
    expect(r.lanes.made.at(-1)).toBe(1);
    expect(r.lanes.live.at(-3)).toBe(1);
    expect(r.lanes.used.every((d) => d === 0)).toBe(true);
    expect(r.lanes.made).toHaveLength(MEASURE_DAYS);
    expect(r.weekEvents.at(-1)).toBe(2);
    expect(r.from).toBe("2026-09-22");
  });

  it("charts only usage measures as people using it, and never counts a snapshot as a day worked", () => {
    const r = readingsFrom(
      [repo],
      [
        event(0, "measure", "source", { name: "stars", value: 0, unit: "" }),
        event(1, "measure", "source", { name: "users", value: 12, unit: "" }),
      ],
      NOW,
    );
    expect(r.lanes.used.at(-1)).toBe(0);
    expect(r.lanes.used.at(-2)).toBe(1);
    expect(r.measures.daysWorked).toBe(0);
  });

  it("counts a preview deploy as progress, not as going live", () => {
    const preview = { ...event(0, "deploy"), title: "Deployed to Preview" };
    const r = readingsFrom([repo], [preview, event(1, "deploy")], NOW);
    expect(r.measures.daysWorked).toBe(2);
    expect(r.lanes.live.at(-1)).toBe(0);
    expect(r.lanes.made.at(-1)).toBe(1);
    expect(r.measures.happened.at(-1)?.live).toBe(1);
  });

  it("says no source is connected rather than showing a zero", () => {
    const r = readingsFrom([], [], NOW);
    expect(r.connected).toEqual([]);
    expect(r.focus).toBe(
      "No source is connected, so nothing has been read yet.",
    );
    expect(r.quiet).toBe(true);
    expect(r.agentHelp).toBeNull();
  });

  it("states how long it has been quiet first", () => {
    const r = readingsFrom([repo], [event(20), event(21)], NOW);
    expect(r.sinceEvidence).toBe(20);
    expect(r.quiet).toBe(true);
    expect(r.focus).toMatch(/^Quiet for 20 days\. The last progress read was/u);
  });

  it("states a failed check before pace", () => {
    const r = readingsFrom(
      [repo],
      [
        event(0),
        event(0, "check", "source", { name: "Home page", result: "fail" }),
      ],
      NOW,
    );
    expect(r.focus).toBe("Its last check failed: Home page.");
  });

  it("otherwise states days worked as a fact", () => {
    const r = readingsFrom([repo], [event(0), event(3)], NOW);
    expect(r.quiet).toBe(false);
    expect(r.focus).toBe("2 of the last 28 days had progress.");
  });
});
