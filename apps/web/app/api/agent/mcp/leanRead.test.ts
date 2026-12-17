import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  ANSWER_BUDGET,
  busiestRow,
  leanAgents,
  leanPortfolio,
  leanRecord,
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

  it("keeps facts and weekly figures, and leaves daily series to detail", () => {
    const lean = JSON.stringify(leanRecord(busyRecord(), false));
    expect(lean).toContain('"daysWorked":12');
    expect(lean).toContain('"weekEvents"');
    expect(lean).toContain('"urgent"');
    expect(lean).toContain('"weeks"');
    expect(lean).not.toContain('"days":');
    expect(lean).not.toContain('"lanes"');
    const full = JSON.stringify(leanRecord(busyRecord(), true));
    expect(full).toContain('"days":');
    expect(full).toContain('"lanes"');
  });
});

describe("the first read of every project", () => {
  const rows = [
    { project: { id: "empty", name: "Empty" }, state: { activity: [0, 0, 0] } },
    { project: { id: "busy", name: "Busy" }, state: { activity: [2, 0, 5] } },
    { project: { id: "some", name: "Some" }, state: { activity: [0, 9, 0] } },
    { project: { id: "bare", name: "Bare" } },
  ];

  it("points at the project that moved on the most days, not the first listed", () => {
    expect(busiestRow(rows)?.project.id).toBe("busy");
    expect(busiestRow(rows.slice(3).concat(rows.slice(0, 1)))?.project.id).toBe(
      "bare",
    );
    expect(busiestRow([])).toBeUndefined();
  });

  it("drops a row's trend and, unless asked, the agents' call log", () => {
    expect(
      leanPortfolio({ projects: [{ project: { id: "p1" }, trend: [1, 2] }] }),
    ).toEqual({ projects: [{ project: { id: "p1" } }] });
    const agents = {
      agents: [{ id: "a1" }],
      recent: [{}],
      calls: { calls: [] },
    };
    expect(leanAgents(agents, false)).toEqual({ agents: [{ id: "a1" }] });
    expect(leanAgents(agents, true)).toEqual(agents);
  });
});
