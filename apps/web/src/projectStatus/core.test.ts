import { describe, expect, it } from "vitest";

import { projectStatusSchema } from "./contracts";
import {
  bucketMoves,
  composeProjectStatus,
  memberProfileHref,
  shippedSince,
  sortByNeedsViewer,
  type ProjectStatusInput,
  type StatusMemberInput,
  type StatusTaskInput,
} from "./core";

import {
  modelChangeSchema,
  type ModelChangeInput,
  type PresenceSession,
  type ProjectModel,
} from "@/projectModel/contracts";
import { applyModelChanges, emptyModel } from "@/projectModel/core";

const now = new Date("2026-10-19T16:00:00Z");
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000);

const member = (
  builderId: string,
  role: StatusMemberInput["role"],
  overrides: Partial<StatusMemberInput> = {},
): StatusMemberInput => ({
  builderId,
  role,
  name: builderId[0]?.toUpperCase() + builderId.slice(1),
  handle: builderId,
  profilePublic: true,
  disabled: false,
  ...overrides,
});

const members = [
  member("jacob", "owner"),
  member("marshall", "co_owner"),
  member("noah", "collaborator", { profilePublic: false }),
];

function model(...changes: ModelChangeInput[]): ProjectModel {
  return applyModelChanges(
    emptyModel("jacob", "bp"),
    [
      {
        kind: "setGoal",
        goal: {
          id: "g1",
          title: "People in the room",
          unit: "people",
          target: 30,
          targetDate: null,
          current: 10,
        },
      },
      ...changes,
    ].map((change) => modelChangeSchema.parse(change)),
    "jacob",
    "edit",
    daysAgo(1),
  );
}

const propose = (id: string, text: string): ModelChangeInput => ({
  kind: "proposeMove",
  move: { id, text, goalIds: ["g1"] },
});

const task = (
  moveId: string,
  status: StatusTaskInput["status"],
  connectionOwnerId = "jacob",
): StatusTaskInput => ({
  id: `task-${moveId}`,
  moveId,
  moveText: moveId,
  status,
  runner: "claude-routine",
  connectionOwnerId,
  history: [{ at: daysAgo(0.5).toISOString(), by: "marshall", status }],
});

const session = (
  builderId: string,
  reportedAt: Date,
  sessionId = `s-${builderId}`,
): PresenceSession => ({
  sessionId,
  builderId,
  agent: "claude-code",
  summary: "Wiring the venue form",
  paths: [],
  partId: null,
  goalIds: [],
  startedAt: reportedAt.toISOString(),
  reportedAt: reportedAt.toISOString(),
});

function input(
  overrides: Partial<ProjectStatusInput> = {},
): ProjectStatusInput {
  return {
    project: { id: "bp", ownerId: "jacob", title: "Buffalo Projects" },
    viewerId: "jacob",
    members,
    entries: [],
    model: null,
    presence: [],
    tasks: [],
    now,
    ...overrides,
  };
}

describe("shipped", () => {
  it("keeps entries and done moves from the last 14 days, newest first", () => {
    const shipped = shippedSince(
      [
        {
          id: "e-new",
          builderId: "marshall",
          title: "Launched sign-up",
          occurredAt: daysAgo(1),
        },
        {
          id: "e-old",
          builderId: "jacob",
          title: "Old work",
          occurredAt: daysAgo(15),
        },
        {
          id: "e-draft",
          builderId: "jacob",
          title: "Agent draft awaiting approval",
          occurredAt: daysAgo(1),
          agentDrafted: true,
        },
      ],
      {
        ...model(propose("m1", "Book the venue")),
        moves: model(propose("m1", "Book the venue")).moves.map((move) => ({
          ...move,
          status: "done" as const,
          closedAt: daysAgo(0.5).toISOString(),
          assigneeId: "noah",
        })),
      },
      now,
    );
    expect(shipped.map((item) => [item.kind, item.id, item.builderId])).toEqual(
      [
        ["move", "m1", "noah"],
        ["entry", "e-new", "marshall"],
      ],
    );
  });
});

describe("move buckets", () => {
  const base = model(
    propose("m-wait", "Sign the lease"),
    propose("m-block", "Ship payments"),
    propose("m-task", "Write the report"),
    propose("m-review", "Fix the importer"),
    propose("m-plain", "Email the 14"),
    { kind: "assignMove", moveId: "m-plain", assigneeId: "noah" },
    {
      kind: "setMoveBlocked",
      moveId: "m-wait",
      blockedOn: "Draft not back",
      waitingOn: { label: "the landlord" },
    },
    {
      kind: "setMoveBlocked",
      moveId: "m-block",
      blockedOn: "Stripe review pending",
      waitingOn: null,
    },
  );

  it("puts every open move in exactly one bucket", () => {
    const buckets = bucketMoves(base, [
      task("m-task", "proposed"),
      task("m-review", "returned", "marshall"),
    ]);
    expect(buckets.waitingOn).toEqual(
      expect.arrayContaining([
        {
          kind: "move",
          moveId: "m-wait",
          text: "Sign the lease",
          waitingOn: { kind: "outside", label: "the landlord" },
          reason: "Draft not back",
          assigneeId: null,
        },
        expect.objectContaining({
          kind: "agentTask",
          moveId: "m-task",
          action: "start",
          waitingOn: { kind: "member", builderId: "jacob" },
        }),
        expect.objectContaining({
          kind: "agentTask",
          moveId: "m-review",
          action: "review",
          waitingOn: { kind: "member", builderId: "marshall" },
        }),
      ]),
    );
    expect(buckets.blocked).toEqual([
      {
        moveId: "m-block",
        text: "Ship payments",
        blockedOn: "Stripe review pending",
        assigneeId: null,
      },
    ]);
    expect(buckets.inProgress).toEqual([
      {
        kind: "move",
        moveId: "m-plain",
        text: "Email the 14",
        assigneeId: "noah",
        tasked: false,
        agent: null,
      },
    ]);
    const all = [
      ...buckets.waitingOn.map((item) => item.moveId),
      ...buckets.blocked.map((item) => item.moveId),
      ...buckets.inProgress.flatMap((item) =>
        item.kind === "move" ? [item.moveId] : [],
      ),
    ];
    expect(all.sort()).toEqual(
      ["m-block", "m-plain", "m-review", "m-task", "m-wait"].sort(),
    );
  });

  it("shows a started agent task as in progress with its runner", () => {
    const buckets = bucketMoves(model(propose("m1", "Fix it")), [
      task("m1", "started", "marshall"),
    ]);
    expect(buckets.inProgress[0]).toMatchObject({
      moveId: "m1",
      agent: {
        runner: "claude-routine",
        builderId: "marshall",
        status: "started",
      },
    });
  });

  it("ignores finished agent tasks and closed moves", () => {
    const closed = applyModelChanges(
      model(propose("m1", "Done thing"), propose("m2", "Open thing")),
      [
        modelChangeSchema.parse({
          kind: "closeMove",
          moveId: "m1",
          outcome: "done",
        }),
      ],
      "jacob",
      "edit",
      now,
    );
    const buckets = bucketMoves(closed, [task("m2", "accepted")]);
    expect(
      buckets.inProgress.map((item) => item.kind === "move" && item.moveId),
    ).toEqual(["m2"]);
    expect(buckets.waitingOn).toEqual([]);
  });
});

describe("composeProjectStatus", () => {
  it("works without the Project model: shipped, members and activity only", () => {
    const status = composeProjectStatus(
      input({
        entries: [
          {
            id: "e1",
            builderId: "marshall",
            title: "Shipped the map",
            occurredAt: daysAgo(2),
          },
        ],
        presence: [session("marshall", daysAgo(0))],
        tasks: [task("m1", "proposed")],
      }),
    );
    expect(projectStatusSchema.parse(status)).toEqual(status);
    expect(status.modelEnabled).toBe(false);
    expect(status.modelRevision).toBeNull();
    expect(status.viewer).toEqual({
      builderId: "jacob",
      role: "owner",
      canEditModel: false,
    });
    expect(status.inProgress).toEqual([]);
    expect(status.blocked).toEqual([]);
    expect(status.waitingOn).toEqual([]);
    expect(status.shipped.map((item) => item.id)).toEqual(["e1"]);
    expect(
      status.members.find((item) => item.builderId === "marshall")
        ?.lastActivity,
    ).toEqual({
      kind: "entry",
      label: "Logged “Shipped the map”",
      at: daysAgo(2).toISOString(),
    });
    expect(status.lastActivityAt).toBe(daysAgo(2).toISOString());
  });

  it("adds live agent presence to in progress and counts what waits on the viewer", () => {
    const status = composeProjectStatus(
      input({
        model: model(
          propose("m-mine", "Approve the budget"),
          propose("m-assigned", "Draft the agenda"),
          {
            kind: "setMoveBlocked",
            moveId: "m-mine",
            blockedOn: null,
            waitingOn: { builderId: "jacob" },
          },
          { kind: "assignMove", moveId: "m-assigned", assigneeId: "jacob" },
        ),
        presence: [
          session("marshall", new Date(now.getTime() - 5 * 60_000)),
          session("noah", new Date(now.getTime() - 2 * 3_600_000), "stale"),
          session("stranger", now, "outsider"),
        ],
        tasks: [task("m-other", "proposed")],
      }),
    );
    expect(status.modelEnabled).toBe(true);
    expect(status.viewer.canEditModel).toBe(true);
    expect(status.inProgress).toEqual([
      expect.objectContaining({ kind: "move", moveId: "m-assigned" }),
      expect.objectContaining({
        kind: "agent",
        sessionId: "s-marshall",
        builderId: "marshall",
      }),
    ]);
    expect(status.needsViewer).toBe(1);
    expect(status.assignedToViewer).toBe(1);
    // A stale session still counts as that member's last activity.
    expect(
      status.members.find((item) => item.builderId === "noah")?.lastActivity
        ?.kind,
    ).toBe("agent");
  });

  it("links a member's profile only when their profile is public", () => {
    const status = composeProjectStatus(
      input({
        members: [
          member("jacob", "owner"),
          member("marshall", "co_owner", { profilePublic: false }),
          member("noah", "collaborator", { handle: null }),
          member("gone", "collaborator", { disabled: true }),
        ],
      }),
    );
    expect(
      status.members.map((item) => [item.builderId, item.profileHref]),
    ).toEqual([
      ["jacob", "/b/jacob"],
      ["marshall", null],
      ["noah", null],
      ["gone", null],
    ]);
    expect(status.members[3]?.name).toBe("A former member");
  });

  it("does not let a collaborator edit the model and refuses a non-member viewer", () => {
    const status = composeProjectStatus(
      input({ viewerId: "noah", model: model() }),
    );
    expect(status.viewer).toEqual({
      builderId: "noah",
      role: "collaborator",
      canEditModel: false,
    });
    expect(() => composeProjectStatus(input({ viewerId: "stranger" }))).toThrow(
      /not a member/u,
    );
  });

  it("attributes model edits, proposals and agent task steps to members", () => {
    const status = composeProjectStatus(
      input({
        model: model(propose("m1", "Book the room")),
        tasks: [task("m1", "started")],
      }),
    );
    const byId = Object.fromEntries(
      status.members.map((item) => [item.builderId, item.lastActivity?.kind]),
    );
    // The proposal and the model edit share a time; the specific one wins.
    expect(byId).toEqual({ jacob: "move", marshall: "task", noah: undefined });
  });
});

describe("team order", () => {
  it("puts what waits on the viewer first, then stuck work, then recency", () => {
    const quiet = composeProjectStatus(
      input({
        project: { id: "quiet", ownerId: "jacob", title: "Quiet" },
        entries: [
          {
            id: "e",
            builderId: "jacob",
            title: "Recent",
            occurredAt: daysAgo(0),
          },
        ],
      }),
    );
    const stuck = composeProjectStatus(
      input({
        project: { id: "stuck", ownerId: "jacob", title: "Stuck" },
        model: model(propose("m", "Ship"), {
          kind: "setMoveBlocked",
          moveId: "m",
          blockedOn: "Waiting for keys",
          waitingOn: null,
        }),
      }),
    );
    const needsMe = composeProjectStatus(
      input({
        project: { id: "needs", ownerId: "marshall", title: "Needs me" },
        model: model(propose("m", "Approve"), {
          kind: "setMoveBlocked",
          moveId: "m",
          blockedOn: null,
          waitingOn: { builderId: "jacob" },
        }),
      }),
    );
    expect(
      sortByNeedsViewer([quiet, stuck, needsMe]).map((item) => item.project.id),
    ).toEqual(["needs", "stuck", "quiet"]);
  });
});

describe("member profile links", () => {
  it("encodes handles", () => {
    expect(memberProfileHref(member("a b", "owner", { handle: "a b" }))).toBe(
      "/b/a%20b",
    );
  });
});
