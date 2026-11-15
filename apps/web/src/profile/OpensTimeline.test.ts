import { describe, expect, it } from "vitest";

import { opensByDay } from "./OpensTimeline";
import type { Opener } from "./tableModel";

const NOW = Date.parse("2026-11-15T18:00:00Z");

function opener(name: string, times: string[]): Opener {
  return {
    person: { name, initials: name.slice(0, 2).toUpperCase(), photo: null },
    opens: times.length,
    at: times.at(-1) ?? "",
    times,
    last: "",
    fresh: false,
    exchangeId: name,
    live: true,
  };
}

describe("opens as faces on days", () => {
  it("puts each open on its day and counts a person once per day", () => {
    const lanes = opensByDay(
      [
        opener("Tasha", ["2026-11-14T15:00:00Z", "2026-11-14T16:00:00Z"]),
        opener("Pat", ["2026-11-15T12:00:00Z"]),
      ],
      7,
      NOW,
    );
    expect(lanes).toHaveLength(7);
    expect(lanes[5]?.people).toEqual([
      { person: expect.objectContaining({ name: "Tasha" }), count: 2 },
    ]);
    expect(lanes[6]?.people.map((one) => one.person.name)).toEqual(["Pat"]);
    expect(lanes.slice(0, 5).every((lane) => lane.people.length === 0)).toBe(
      true,
    );
  });

  it("leaves out opens older than the window and any in the future", () => {
    const lanes = opensByDay(
      [opener("Sam", ["2026-10-01T12:00:00Z", "2026-11-20T12:00:00Z"])],
      7,
      NOW,
    );
    expect(lanes.every((lane) => lane.people.length === 0)).toBe(true);
  });
});
