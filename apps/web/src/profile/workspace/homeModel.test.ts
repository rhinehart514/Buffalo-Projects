import type { Handoff } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { composeHome } from "./homeModel";

import type { ImportedProject } from "@/projectImport/github";
import type { ImportState } from "@/projectImport/model";

// A Tuesday morning in Buffalo: the build night is tonight.
const NOW = Date.parse("2026-11-10T14:00:00Z");

function days(counts: Record<number, number>): number[] {
  // index 29 is today
  return Array.from({ length: 30 }, (_, index) => counts[29 - index] ?? 0);
}

function project(overrides: Partial<ImportedProject> = {}): ImportedProject {
  return {
    fullName: "me/app",
    name: "app",
    owner: "me",
    ownerIsOrg: false,
    private: false,
    description: null,
    topics: [],
    languages: [],
    liveUrl: "https://app.example.org",
    liveUrlSource: "homepage",
    liveStatus: 200,
    lastDeploy: null,
    deployHistory: [],
    iconUrl: null,
    lastCommit: null,
    pushedAt: "2026-11-09T22:00:00Z",
    commits30d: 10,
    commitsCapped: false,
    agentCommits30d: 0,
    activeDays30d: 3,
    commitsByDay: days({ 0: 4, 1: 6 }),
    people: ["me"],
    agents: [],
    stage: "live",
    findings: [],
    ...overrides,
  };
}

function state(projects: ImportedProject[]): ImportState {
  return {
    login: "me",
    importedAt: "2026-11-10T06:00:00.000Z",
    source: "oauth",
    projects,
    choices: {},
  };
}

function handoff(overrides: Partial<Handoff> = {}): Handoff {
  return {
    id: "h1",
    repo: "me/radar",
    kind: "fix",
    title: "Fix the failing deploys",
    brief: "",
    status: "queued",
    createdAt: "2026-11-10T07:00:00Z",
    ...overrides,
  };
}

const radar = project({
  fullName: "me/radar",
  name: "radar",
  liveUrl: "https://radar.example.org",
  liveStatus: 503,
  commits30d: 15,
  commitsByDay: days({ 3: 5, 4: 6, 5: 4 }),
});

describe("composeHome", () => {
  it("asks about what broke, offers it to an agent, and sums the month", () => {
    const home = composeHome({
      name: "Jacob Rhinehart",
      state: state([project(), radar]),
      checks: [],
      handoffs: [],
      nowMs: NOW,
    });
    expect(home.connected).toBe(true);
    expect(home.questions).toHaveLength(1);
    expect(home.questions[0]).toMatchObject({
      question: "radar.example.org returns 503.",
      yes: "Hand it to your agent",
      onYes: { kind: "handoff", repo: "me/radar" },
    });
    expect(home.groundLine).toBe("25 commits across 2 projects in 30 days.");
    expect(home.series.at(-1)).toBe(4);
    expect(home.night?.label).toBe("Tonight · 6–9 pm");
    expect(home.pickUp?.statement).toBe(
      "radar stopped Saturday, 15 commits in.",
    );
  });

  it("stops asking once an agent holds the fix, and says who has it", () => {
    const home = composeHome({
      name: "Jacob",
      state: state([project(), radar]),
      checks: [],
      handoffs: [handoff({ status: "claimed", claimedBy: "cli:mac-mini" })],
      nowMs: NOW,
    });
    expect(home.questions).toEqual([]);
    expect(home.withAgent).toMatchObject({
      statement: "radar: Fix the failing deploys",
      detail: "mac-mini has it.",
    });
  });

  it("leads the record with what holds and shows what broke as broken", () => {
    const home = composeHome({
      name: "Jacob",
      state: state([project(), radar]),
      checks: [],
      handoffs: [],
      nowMs: NOW,
    });
    expect(home.staysTrue.statement).toBe(
      "radar: 15 commits on 3 days in the last 30, today.",
    );
    expect(
      home.staysTrue.groups.map((group) => [
        group.about,
        group.lines.map((line) => [line.says, line.holds]),
      ]),
    ).toEqual([
      [
        "app",
        [
          ["app.example.org answered.", true],
          ["10 commits on 3 days in the last 30.", true],
        ],
      ],
      ["radar", [["radar.example.org returned 503.", false]]],
    ]);
    expect(home.staysTrue.more).toBeUndefined();
  });

  it("invites a builder with no import to connect, without inventing anything", () => {
    const home = composeHome({
      name: "Ada",
      state: null,
      checks: [],
      handoffs: [],
      nowMs: NOW,
    });
    expect(home).toMatchObject({ connected: false, questions: [] });
    expect(home.staysTrue.groups).toEqual([]);
    expect(home.series.every((count) => count === 0)).toBe(true);
  });
});

describe("composeHome dates", () => {
  it("names the next night and marks the month in Buffalo time", () => {
    const wednesday = Date.parse("2026-11-11T14:00:00Z");
    const home = composeHome({
      name: "A",
      state: null,
      checks: [],
      handoffs: [],
      nowMs: wednesday,
    });
    expect(home.night?.label).toBe("Tuesday, Nov 17 · 6–9 pm");
    expect(home.marks).toEqual([
      "Oct 13",
      "Oct 21",
      "Oct 28",
      "Nov 4",
      "Today",
    ]);
  });
});

describe("composeHome record length", () => {
  it("lists four projects and links the rest", () => {
    const many = Array.from({ length: 6 }, (_, index) =>
      project({ fullName: `me/p${index}`, name: `p${index}` }),
    );
    const home = composeHome({
      name: "A",
      state: state(many),
      checks: [],
      handoffs: [],
      nowMs: NOW,
    });
    expect(home.staysTrue.groups).toHaveLength(4);
    expect(home.staysTrue.more).toEqual({
      label: "2 more projects on your grid",
      href: "/app/import",
    });
  });
});
