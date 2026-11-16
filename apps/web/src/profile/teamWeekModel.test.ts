import { describe, expect, it } from "vitest";

import type { ProjectRow, TimelineDay } from "./tableModel";
import { fewNames, teamCanSee, teamWeek, type WeekRow } from "./teamWeekModel";

const DANA = { name: "Coach Dana", initials: "CD", photo: null };

function day(label: string, today = false, name = "Sun 15"): TimelineDay {
  return { day: name, today, label, tone: "ink", people: label ? [DANA] : [] };
}

function row(
  name: string,
  level: ProjectRow["sharing"]["level"],
  week: TimelineDay[],
  owner: ProjectRow["owner"] = null,
): WeekRow {
  return {
    id: name,
    projectId: name,
    name,
    owner,
    sharing: { level, word: "", tone: "quiet", team: [], named: [] },
    week,
  };
}

const quiet = (count: number) =>
  Array.from({ length: count }, (_, index) => day("", false, `d${index}`));

describe("the team's week", () => {
  it("keeps private projects out and puts the newest day first", () => {
    const entries = teamWeek([
      row("Hidden", "private", [...quiet(6), day("sent", true)]),
      row("Candles", "team", [day("opened", false, "Tue 10"), ...quiet(6)]),
      row("Bikes", "link", [...quiet(6), day("sent · 20 min ago", true)]),
    ]);
    expect(entries.map((entry) => entry.project)).toEqual(["Bikes", "Candles"]);
    expect(entries[0]).toMatchObject({
      day: "Today",
      what: "Sent",
      when: "20 min ago",
      people: [DANA],
    });
    expect(entries[1]).toMatchObject({
      day: "Tue 10",
      what: "Opened",
      when: null,
    });
  });

  it("says nothing on a week where nothing happened", () => {
    expect(teamWeek([row("Candles", "team", quiet(7))])).toEqual([]);
  });

  it("counts a teammate's project as one the team sees", () => {
    expect(teamCanSee(row("Theirs", "private", [], DANA))).toBe(true);
    expect(teamCanSee(row("Mine", "private", []))).toBe(false);
  });
});

describe("a person's shared work in a row", () => {
  it("names two whole and counts the rest", () => {
    expect(
      fewNames([
        "Elmwood Candle Co",
        "Grant Street Bike Repair",
        "Buffalo Projects",
      ]),
    ).toBe("Elmwood Candle Co, Grant Street Bike Repair and 1 more");
    expect(fewNames(["A", "B"])).toBe("A and B");
    expect(fewNames(["A"])).toBe("A");
    expect(fewNames([])).toBe("Nothing shared with the team yet");
  });
});
