import { describe, expect, it } from "vitest";

import type { ProjectRow, TimelineDay } from "./tableModel";
import {
  fewNames,
  teamCanSee,
  teamRows,
  teamWeek,
  type WeekRow,
} from "./teamWeekModel";

import { importedProjectSchema } from "@/projectImport/github";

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

describe("the rows one team sees", () => {
  const project = (fullName: string) =>
    importedProjectSchema.parse({
      fullName,
      name: fullName.split("/")[1],
      owner: fullName.split("/")[0],
      ownerIsOrg: false,
      private: false,
      description: null,
      topics: [],
      languages: [],
      liveUrl: null,
      liveUrlSource: null,
      liveStatus: null,
      lastDeploy: null,
      pushedAt: "2026-11-12T12:00:00.000Z",
      commits30d: 3,
      commitsCapped: false,
      agentCommits30d: 0,
      activeDays30d: 2,
      people: [],
      agents: [],
      stage: "quiet",
      findings: [],
    });
  const part = (uid: string, name: string, repos: string[]) => ({
    person: { uid, name, login: null },
    projects: repos.map(project),
    choices: Object.fromEntries(
      repos.map((repo) => [repo, { show: true, sharing: "team" as const }]),
    ),
    checks: [],
    handoffs: [],
  });

  it("holds your own rows and this team's teammates, never the profile's other team or your own part again", () => {
    // SAFETY: only the fields teamRows reads are set; the rest stay unread.
    const mine = { ...row("Candles", "team", []), owner: null } as ProjectRow;
    // SAFETY: as above, a row the profile drew from its first team.
    const otherTeam = { ...row("Theirs", "team", [], DANA) } as ProjectRow;
    const rows = teamRows(
      [mine, otherTeam],
      { id: "t2", name: "Second" },
      {
        viewer: "me",
        members: [
          part("me", "Me", ["me/secret"]),
          part("tasha", "Tasha", ["tokafor/erie"]),
        ],
      },
      Date.parse("2026-11-13T12:00:00.000Z"),
    );
    expect(rows.map((r) => [r.name, r.owner?.name ?? null])).toEqual([
      ["Candles", null],
      ["erie", "Tasha"],
    ]);
  });
});
