import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  ANSWER_BUDGET,
  busiestRow,
  leanAgents,
  leanPortfolio,
  leanRecord,
  nowOf,
  RECENT_LIMIT,
} from "buffalo-projects-mcp/servers";

/** A day-by-day series over twelve weeks, as the record's readings carry. */
const daily = Array.from({ length: 84 }, (_, day) => day % 3);

/** A busy project as /api/projects/:id answers: 200 events and every series. */
function busyRecord() {
  return {
    recent: Array.from({ length: 200 }, (_, index) => ({
      id: `event-${index}`,
      kind: "commit",
      title: `feat: a change worth a full commit title, number ${index}`,
      body: null,
      at: "2026-12-17T09:30:14.148Z",
      actor: { kind: "source", sourceId: "repo-1", adapter: "github" },
      url: `https://github.com/example/project/commit/${index}`,
      data: { sha: `sha-${index}`, additions: 120, deletions: 14 },
      loopId: null,
      expiresAt: null,
    })),
    project: { id: "p1", name: "Koda" },
    photos: Array.from({ length: 200 }, (_, index) => ({
      id: `0b0e2f0e-3f0f-4c57-9d0c-${String(index).padStart(12, "0")}`,
      day: "2026-12-12",
      words: "x".repeat(140),
      addedBy: "x".repeat(28),
      addedAt: "2026-12-13T00:00:00.000Z",
    })),
    measures: {
      measures: { days: daily, daysWorked: 12, when: [daily, daily] },
      lanes: { made: daily, live: daily },
      sourceDays: { "repo-1": daily },
      reached: daily,
      evidence: { days28: { newest: [{ title: "x".repeat(400) }] } },
      weekEvents: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3],
      focus: "12 of the last 28 days had progress.",
      health: {
        score: 55,
        weeks: [null, null, null, null, null, null, null, null, 40, 48, 52, 55],
        urgent: Array.from({ length: 3 }, () => ({
          fact: "A fact",
          points: 11,
        })),
        funding: { meets: 4, unknown: 2 },
      },
    },
  };
}

describe("a project read an agent can hold", () => {
  it("stays under the answer budget for a project with 200 events", () => {
    const size = JSON.stringify(leanRecord(busyRecord(), false)).length;
    expect(
      size,
      `buffalo.project answered ${size} characters, over ANSWER_BUDGET (${ANSWER_BUDGET}). Move what grew behind detail: true in apps/mcp/src/lean.ts, or lower RECENT_LIMIT; don't raise the budget.`,
    ).toBeLessThan(ANSWER_BUDGET);
  });

  it("keeps the newest events and says how many it left out", () => {
    const lean = z
      .object({
        recent: z.array(z.looseObject({ id: z.string() })),
        recentOlder: z.number(),
      })
      .parse(leanRecord(busyRecord(), false));
    expect(lean.recent).toHaveLength(RECENT_LIMIT);
    expect(lean.recent[0]?.id).toBe("event-0");
    expect(lean.recent[0]).not.toHaveProperty("body");
    expect(lean.recentOlder).toBe(180);
  });

  it("carries the newest photos, and every one with detail", () => {
    const photosOf = (detail: boolean) =>
      z
        .object({
          photos: z.array(z.looseObject({ id: z.string() })),
          photosOlder: z.number().optional(),
        })
        .parse(leanRecord(busyRecord(), detail));
    expect(photosOf(false).photos).toHaveLength(20);
    expect(photosOf(false).photosOlder).toBe(180);
    expect(photosOf(true).photos).toHaveLength(200);
  });

  it("keeps facts and weekly figures, and leaves daily series to detail", () => {
    const lean = JSON.stringify(leanRecord(busyRecord(), false));
    expect(lean).toContain('"daysWorked":12');
    expect(lean).toContain('"weekEvents"');
    expect(lean).not.toContain('"days":');
    expect(lean).not.toContain('"lanes"');
    const full = JSON.stringify(leanRecord(busyRecord(), true));
    expect(full).toContain('"days":');
    expect(full).toContain('"lanes"');
  });

  it("leaves the health score underneath and keeps the funding count", () => {
    for (const detail of [false, true]) {
      const lean = JSON.stringify(leanRecord(busyRecord(), detail));
      expect(lean).not.toMatch(/"health"|"score"|"points"/u);
      expect(lean).toContain('"funding":{"meets":4,"unknown":2}');
    }
  });
});

describe("the first read of every project", () => {
  const rows = [
    { project: { id: "empty", name: "Empty" }, state: { activity: [0, 0, 0] } },
    { project: { id: "busy", name: "Busy" }, state: { activity: [2, 0, 5] } },
    { project: { id: "some", name: "Some" }, state: { activity: [0, 9, 0] } },
    { project: { id: "bare", name: "Bare" } },
  ];

  it("points at the project with the most recorded this week, then the most days", () => {
    expect(busiestRow(rows)?.project.id).toBe("some");
    // The same total: the one that moved on more days.
    expect(
      busiestRow([
        { project: { id: "burst" }, state: { activity: [0, 6, 0] } },
        { project: { id: "steady" }, state: { activity: [2, 2, 2] } },
      ])?.project.id,
    ).toBe("steady");
    // A week of work beats an older, longer run.
    expect(
      busiestRow([
        {
          project: { id: "older" },
          state: { activity: [3, 3, 3, 3, 3, 0, 0, 0, 0, 0, 0, 0] },
        },
        {
          project: { id: "now" },
          state: { activity: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9, 1] },
        },
      ])?.project.id,
    ).toBe("now");
    expect(busiestRow(rows.slice(3).concat(rows.slice(0, 1)))?.project.id).toBe(
      "bare",
    );
    expect(busiestRow([])).toBeUndefined();
  });

  it("drops a row's trend and, unless asked, the agents' call log", () => {
    expect(
      leanPortfolio({ projects: [{ project: { id: "p1" }, trend: [1, 2] }] }),
    ).toEqual({ projects: [{ project: { id: "p1" } }] });
    // A list to pick from: checks, measures, members and photos wait for one project's read.
    expect(
      leanPortfolio({
        projects: [
          {
            project: { id: "p1", memberIds: ["u1"] },
            state: {
              stage: "live",
              checks: [{}],
              measures: [{}],
              failingChecks: [],
            },
          },
        ],
        people: {
          u1: { name: "Ana", initials: "A", photo: "https://x/y.png" },
        },
      }),
    ).toEqual({
      projects: [
        { project: { id: "p1" }, state: { stage: "live", failingChecks: [] } },
      ],
      people: { u1: { name: "Ana" } },
    });
    const agents = {
      agents: [{ id: "a1" }],
      recent: [{}],
      calls: { calls: [] },
    };
    expect(leanAgents(agents, false)).toEqual({ agents: [{ id: "a1" }] });
    expect(leanAgents(agents, true)).toEqual(agents);
  });
});

describe("what a project's now says when little can be read", () => {
  const idea = {
    sources: [],
    measures: { health: { urgent: [], funding: { meets: 10, unknown: 18 } } },
  };

  it("gives an idea with nothing built what is open to it", () => {
    expect(nowOf("p1", idea, null)).toEqual([
      {
        kind: "open",
        what: "10 funding programs are open to this project by their stated rules; 18 more depend on company facts nobody has answered yet",
        call: 'buffalo.funding { projectId: "p1" }',
      },
    ]);
  });

  it("names a repo nothing was read from, and never counts its silence as no progress", () => {
    const now = nowOf(
      "p1",
      {
        sources: [
          { id: "s1", kind: "repo", label: "Koda/app" },
          { id: "s2", kind: "site", label: "https://koda.example" },
        ],
        measures: {
          lastEvidenceAt: null,
          sourceDays: { s1: [0, 0, 0], s2: [0, 1, 1] },
          health: {
            urgent: [
              {
                why: "not-connected",
                fact: "Nothing counts people",
                points: 33,
              },
              {
                why: "below-the-bar",
                fact: "Progress on 0 of the last 28 days",
                points: 11,
              },
            ],
          },
        },
      },
      null,
    );
    expect(now.map((item) => item.kind)).toEqual(["unread", "urgent"]);
    expect(now[0]?.what).toContain("Koda/app");
    expect(now[0]?.what).toContain("private");
    expect(JSON.stringify(now)).not.toContain("Progress on 0");
  });

  it("keeps progress facts once a repo has been read", () => {
    const now = nowOf(
      "p1",
      {
        sources: [{ id: "s1", kind: "repo", label: "Koda/app" }],
        measures: {
          lastEvidenceAt: "2026-12-01T00:00:00.000Z",
          sourceDays: { s1: [0, 2, 0] },
          health: {
            urgent: [{ why: "slowing", fact: "2 days, 9 before", points: 11 }],
          },
        },
      },
      null,
    );
    expect(now.map((item) => item.kind)).toEqual(["urgent"]);
  });
});
