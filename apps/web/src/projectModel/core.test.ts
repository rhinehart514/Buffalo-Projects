import { describe, expect, it } from "vitest";

import type { ModelChangeInput, PresenceSession } from "./contracts";
import {
  modelChangeSchema,
  nextMoveSchema,
  projectModelSchema,
} from "./contracts";
import {
  applyModelChanges,
  detectOverlaps,
  emptyModel,
  ModelRuleBroken,
  presenceView,
  rankMoves,
  renderBrief,
} from "./core";

const now = new Date("2026-10-05T12:00:00Z");
const changes = (...input: ModelChangeInput[]) =>
  input.map((item) => modelChangeSchema.parse(item));

const people: ModelChangeInput = {
  kind: "setGoal",
  goal: {
    id: "g-people",
    title: "People in the room",
    unit: "people",
    target: 30,
    targetDate: "2026-10-13",
    current: 14,
  },
};
const money: ModelChangeInput = {
  kind: "setGoal",
  goal: {
    id: "g-money",
    title: "First paid institution",
    unit: "buyers",
    target: 1,
    targetDate: null,
    current: 0,
  },
};

function seeded() {
  return applyModelChanges(
    emptyModel("jacob", "bp"),
    changes(people, money),
    "jacob",
    "edit",
    now,
  );
}

describe("Project model rules", () => {
  it("records goals with the observation time when a current number is given", () => {
    const model = seeded();
    expect(model.revision).toBe(1);
    expect(
      model.goals.map((goal) => [goal.id, goal.current, goal.observedBy]),
    ).toEqual([
      ["g-people", 14, "owner"],
      ["g-money", 0, "owner"],
    ]);
    expect(model.goals[0]?.observedAt).toBe(now.toISOString());
  });

  it("rejects a fourth goal", () => {
    const four = changes(
      people,
      money,
      {
        kind: "setGoal",
        goal: {
          id: "g3",
          title: "Three",
          unit: "x",
          target: 1,
          targetDate: null,
        },
      },
      {
        kind: "setGoal",
        goal: {
          id: "g4",
          title: "Four",
          unit: "x",
          target: 1,
          targetDate: null,
        },
      },
    );
    expect(() =>
      applyModelChanges(emptyModel("j", "p"), four, "j", "edit", now),
    ).toThrow(ModelRuleBroken);
  });

  it("rejects a progress read with no gap behind it", () => {
    const part = changes({
      kind: "setPart",
      part: {
        id: "p-rev",
        name: "Revenue",
        state: null,
        progress: 20,
        gaps: [],
        goalIds: ["g-money"],
      },
    });
    expect(() =>
      applyModelChanges(seeded(), part, "jacob", "edit", now),
    ).toThrow(/no gaps/u);
  });

  it("accepts a part with a gap and a complete part without one", () => {
    const parts = changes(
      {
        kind: "setPart",
        part: {
          id: "p1",
          name: "Discovery",
          state: "Live",
          progress: 80,
          gaps: ["Newcomer test missing"],
          goalIds: ["g-people"],
        },
      },
      {
        kind: "setPart",
        part: {
          id: "p2",
          name: "Jobs index",
          state: "Live",
          progress: 100,
          gaps: [],
          goalIds: [],
        },
      },
    );
    expect(
      applyModelChanges(seeded(), parts, "jacob", "edit", now).parts,
    ).toHaveLength(2);
  });

  it("requires every next move to name a known goal", () => {
    expect(() =>
      modelChangeSchema.parse({
        kind: "proposeMove",
        move: { id: "m1", text: "Do it", goalIds: [] },
      }),
    ).toThrow();
    const unknown = changes({
      kind: "proposeMove",
      move: { id: "m1", text: "Do it", goalIds: ["g-nope"] },
    });
    expect(() =>
      applyModelChanges(seeded(), unknown, "jacob", "edit", now),
    ).toThrow(/unknown goal/u);
  });

  it("lets collaborators propose moves and nothing else", () => {
    const move = changes({
      kind: "proposeMove",
      move: { id: "m1", text: "Send the details email", goalIds: ["g-people"] },
    });
    const next = applyModelChanges(seeded(), move, "noah", "read", now);
    expect(next.moves[0]?.proposedBy).toBe("noah");
    expect(() =>
      applyModelChanges(
        seeded(),
        changes({ kind: "removeGoal", goalId: "g-money" }),
        "noah",
        "read",
        now,
      ),
    ).toThrow(/only propose/u);
  });

  it("refuses to remove a goal that open moves still serve", () => {
    const withMove = applyModelChanges(
      seeded(),
      changes({
        kind: "proposeMove",
        move: { id: "m1", text: "Book a buyer call", goalIds: ["g-money"] },
      }),
      "jacob",
      "edit",
      now,
    );
    expect(() =>
      applyModelChanges(
        withMove,
        changes({ kind: "removeGoal", goalId: "g-money" }),
        "jacob",
        "edit",
        now,
      ),
    ).toThrow(/open next moves/u);
  });

  it("ranks moves by the goal furthest from its target", () => {
    const model = applyModelChanges(
      seeded(),
      changes(
        {
          kind: "proposeMove",
          move: { id: "m-people", text: "Email the 14", goalIds: ["g-people"] },
        },
        {
          kind: "proposeMove",
          move: {
            id: "m-money",
            text: "Book a buyer call",
            goalIds: ["g-money"],
          },
        },
      ),
      "jacob",
      "edit",
      now,
    );
    expect(rankMoves(model).map((move) => move.id)).toEqual([
      "m-money",
      "m-people",
    ]);
  });
});

const session = (
  id: string,
  builderId: string,
  paths: string[],
  reportedAt = now.toISOString(),
): PresenceSession => ({
  sessionId: id,
  builderId,
  agent: "claude-code",
  summary: `Working ${id}`,
  paths,
  partId: null,
  goalIds: [],
  startedAt: reportedAt,
  reportedAt,
});

describe("presence", () => {
  it("finds overlaps when one path contains another", () => {
    const overlaps = detectOverlaps([
      session("a", "jacob", ["apps/web/src/jobs"]),
      session("b", "jacob", ["apps/web/src/jobs/report.ts"]),
      session("c", "noah", ["apps/cli"]),
    ]);
    expect(overlaps).toEqual([
      { sessionIds: ["a", "b"], path: "apps/web/src/jobs" },
    ]);
  });

  it("drops sessions not seen for 30 minutes", () => {
    const stale = session("old", "noah", [], "2026-10-05T11:00:00Z");
    expect(
      presenceView([stale, session("new", "jacob", [])], now).sessions.map(
        (s) => s.sessionId,
      ),
    ).toEqual(["new"]);
  });
});

describe("brief for a new Project", () => {
  it("tells the agent to build the model from the repo and the owner, never guessing numbers", () => {
    const text = renderBrief({
      title: "Puckcast",
      ownerNames: ["Noah"],
      model: emptyModel("noah", "puckcast"),
      presence: { sessions: [], overlaps: [] },
      tasks: [],
      viewerSessionId: null,
      names: new Map(),
      now,
    });
    expect(text).toContain("## Set up this Project's model first");
    expect(text).toContain("Never guess a number.");
    expect(text).toContain("## Rules");
  });
});

describe("brief", () => {
  const model = applyModelChanges(
    seeded(),
    changes(
      {
        kind: "setPart",
        part: {
          id: "p1",
          name: "Tuesday night",
          state: null,
          progress: 40,
          gaps: ["Hosts and capacity unrecorded"],
          goalIds: ["g-people"],
        },
      },
      {
        kind: "proposeMove",
        move: {
          id: "m1",
          text: "Send the Oct 6 details email",
          goalIds: ["g-people"],
        },
      },
    ),
    "jacob",
    "edit",
    now,
  );
  const input = {
    title: "Buffalo Projects",
    ownerNames: ["Jacob", "Marshall", "Noah"],
    model,
    presence: presenceView([session("s1", "marshall", ["apps/web"])], now),
    tasks: [],
    viewerSessionId: "s2",
    names: new Map([["marshall", "Marshall"]]),
    now,
  };

  it("carries goals, parts, moves, other agents and the rules", () => {
    const text = renderBrief(input);
    expect(text).toContain(
      "People in the room: 14 → 30 people by 2026-10-13 (8 days left)",
    );
    expect(text).toContain(
      "Tuesday night:  40% · Hosts and capacity unrecorded",
    );
    expect(text).toContain("1. Send the Oct 6 details email → goal 1 [m1]");
    expect(text).toContain("Marshall's claude-code: Working s1");
    expect(text).toContain("Ask an owner before money");
  });

  it("stays inside its budget by dropping whole sections, never the rules", () => {
    const text = renderBrief(input, 700);
    expect(text.length).toBeLessThanOrEqual(700);
    expect(text).toContain("## Goals");
    expect(text).toContain("## Rules");
    expect(text.split("\n").every((line) => !line.endsWith("…"))).toBe(true);
  });
});

describe("assigned, blocked and waiting moves", () => {
  const withMove = () =>
    applyModelChanges(
      seeded(),
      changes({
        kind: "proposeMove",
        move: { id: "m1", text: "Sign the venue", goalIds: ["g-people"] },
      }),
      "jacob",
      "edit",
      now,
    );

  it("parses moves stored before assignee, blocked and waiting existed", () => {
    const stored = {
      id: "m-old",
      text: "Old move",
      why: null,
      goalIds: ["g-people"],
      proposedBy: "jacob",
      proposedVia: null,
      status: "open",
      createdAt: now.toISOString(),
      closedAt: null,
    };
    expect(nextMoveSchema.parse(stored)).toMatchObject({
      assigneeId: null,
      blockedOn: null,
      waitingOn: null,
    });
    const model = projectModelSchema.parse({
      ...emptyModel("jacob", "bp"),
      goals: seeded().goals,
      moves: [stored],
    });
    expect(model.moves[0]?.waitingOn).toBeNull();
  });

  it("new moves start unassigned and unblocked", () => {
    expect(withMove().moves[0]).toMatchObject({
      assigneeId: null,
      blockedOn: null,
      waitingOn: null,
    });
  });

  it("owners assign a move to a member and mark it blocked on someone", () => {
    const next = applyModelChanges(
      withMove(),
      changes(
        { kind: "assignMove", moveId: "m1", assigneeId: "noah" },
        {
          kind: "setMoveBlocked",
          moveId: "m1",
          blockedOn: "Lease draft not back",
          waitingOn: { label: "the landlord" },
        },
      ),
      "jacob",
      "edit",
      now,
      { memberIds: ["jacob", "noah"] },
    );
    expect(next.moves[0]).toMatchObject({
      assigneeId: "noah",
      blockedOn: "Lease draft not back",
      waitingOn: { label: "the landlord" },
    });
    const cleared = applyModelChanges(
      next,
      changes({ kind: "setMoveBlocked", moveId: "m1", blockedOn: null }),
      "jacob",
      "edit",
      now,
    );
    expect(cleared.moves[0]).toMatchObject({
      blockedOn: null,
      waitingOn: null,
    });
  });

  it("refuses an assignee or member wait outside the Project", () => {
    expect(() =>
      applyModelChanges(
        withMove(),
        changes({ kind: "assignMove", moveId: "m1", assigneeId: "stranger" }),
        "jacob",
        "edit",
        now,
        { memberIds: ["jacob", "noah"] },
      ),
    ).toThrow(/on this Project/u);
    expect(() =>
      applyModelChanges(
        withMove(),
        changes({
          kind: "setMoveBlocked",
          moveId: "m1",
          blockedOn: null,
          waitingOn: { builderId: "stranger" },
        }),
        "jacob",
        "edit",
        now,
        { memberIds: ["jacob", "noah"] },
      ),
    ).toThrow(/on this Project/u);
  });

  it("refuses to change a closed move", () => {
    const closed = applyModelChanges(
      withMove(),
      changes({ kind: "closeMove", moveId: "m1", outcome: "done" }),
      "jacob",
      "edit",
      now,
    );
    expect(() =>
      applyModelChanges(
        closed,
        changes({ kind: "assignMove", moveId: "m1", assigneeId: null }),
        "jacob",
        "edit",
        now,
      ),
    ).toThrow(/open next move/u);
  });

  it("lets a collaborator mark only a move assigned to them blocked", () => {
    const blocked = changes({
      kind: "setMoveBlocked",
      moveId: "m1",
      blockedOn: "Need venue keys",
      waitingOn: { builderId: "jacob" },
    });
    expect(() =>
      applyModelChanges(withMove(), blocked, "noah", "read", now),
    ).toThrow(/only propose/u);
    const assigned = applyModelChanges(
      withMove(),
      changes({ kind: "assignMove", moveId: "m1", assigneeId: "noah" }),
      "jacob",
      "edit",
      now,
    );
    const next = applyModelChanges(assigned, blocked, "noah", "read", now, {
      memberIds: ["jacob", "noah"],
    });
    expect(next.moves[0]?.waitingOn).toEqual({ builderId: "jacob" });
    expect(() =>
      applyModelChanges(
        assigned,
        changes({ kind: "assignMove", moveId: "m1", assigneeId: null }),
        "noah",
        "read",
        now,
      ),
    ).toThrow(/only propose/u);
  });

  it("the brief names who has a move and lists blocked and waiting moves", () => {
    const model = applyModelChanges(
      withMove(),
      changes(
        { kind: "assignMove", moveId: "m1", assigneeId: "noah" },
        {
          kind: "setMoveBlocked",
          moveId: "m1",
          blockedOn: "Lease draft not back",
          waitingOn: { builderId: "jacob" },
        },
      ),
      "jacob",
      "edit",
      now,
    );
    const text = renderBrief({
      title: "Buffalo Projects",
      ownerNames: ["Jacob"],
      model,
      presence: { sessions: [], overlaps: [] },
      tasks: [],
      viewerSessionId: null,
      names: new Map([
        ["noah", "Noah"],
        ["jacob", "Jacob"],
      ]),
      now,
    });
    expect(text).toContain("1. Sign the venue → goal 1 · Noah has it [m1]");
    expect(text).toContain("## Blocked / waiting on");
    expect(text).toContain(
      "- Sign the venue — waiting on Jacob; blocked: Lease draft not back [m1]",
    );
  });
});
