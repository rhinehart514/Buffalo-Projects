import type { RecordEvent, RecordSource, TeamColumn } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { authorizeTeam } from "./access";
import {
  applyGrouping,
  teamReadings,
  teamRows,
  type TeamRowInput,
} from "./table";

import { RecordRuleBroken, type ActorGrant } from "@/projectRecord/core";
import { readingsFrom } from "@/projectRecord/readings";
import { personGrant } from "@/projectRecord/store";

const NOW = new Date("2026-12-14T17:00:00Z");

function row(id: string, name: string, days: readonly number[]): TeamRowInput {
  const source: RecordSource = {
    id: `s-${id}`,
    projectId: id,
    kind: "repo",
    key: `repo:github.com/a/${id}`,
    label: id,
    url: null,
    countsPublicly: true,
    attachedBy: { kind: "person", id: "ana" },
    attachedAt: "2026-09-01T00:00:00.000Z",
  };
  const events: RecordEvent[] = days.map((day, i) => ({
    id: `${id}-${i}`,
    projectId: id,
    kind: "commit",
    title: "Commit",
    body: null,
    at: new Date(NOW.getTime() - day * 86_400_000).toISOString(),
    recordedAt: NOW.toISOString(),
    actor: { kind: "source", sourceId: source.id, adapter: "github" },
    holderId: null,
    sourceId: source.id,
    url: null,
    data: null,
    contentHash: "0".repeat(64),
    supersedeKey: null,
    loopId: null,
    expiresAt: null,
    published: false,
  }));
  return {
    project: { id, name, line: "", status: "active" },
    readings: readingsFrom([source], events, NOW),
  };
}

const columns: TeamColumn[] = [
  { id: "c1", name: "Demo", kind: "value", valueType: "text" },
  { id: "c2", name: "Busy", kind: "formula", formula: "daysWorked >= 3" },
  { id: "c3", name: "Broken", kind: "formula", formula: "nope(" },
];

describe("a team's table", () => {
  const inputs = [row("p1", "Kiln", [0, 1, 2, 3]), row("p2", "Loom", [0])];

  it("puts each project's measures, computed columns and written values in a row", () => {
    const rows = teamRows(
      inputs,
      columns,
      [
        {
          teamId: "t",
          columnId: "c1",
          projectId: "p2",
          value: "Friday",
          by: { kind: "agent", uid: "bo", keyId: "k1", label: "Koda" },
          byUid: "bo",
          at: NOW.toISOString(),
        },
      ],
      { bo: "Bo" },
    );
    expect(rows[0]!.measures.daysWorked).toBe(4);
    expect(rows[0]!.cells).toEqual({
      c1: null,
      c2: { kind: "formula", value: true },
      // A stored formula that no longer parses reads as nothing, never a guess.
      c3: { kind: "formula", value: null },
    });
    expect(rows[1]!.cells["c1"]).toEqual({
      kind: "value",
      value: "Friday",
      by: { kind: "agent", uid: "bo", keyId: "k1", label: "Koda", name: "Bo" },
      at: NOW.toISOString(),
    });
  });

  it("reads how many projects the team is really working on, and where its days went", () => {
    const readings = teamReadings(inputs);
    // 4 and 1 days: 1 ÷ ((4/5)² + (1/5)²) = 25/17.
    expect(readings.reallyWorkedOn).toBeCloseTo(25 / 17, 6);
    expect(readings.reallyWorkedOnByActivity).toBeCloseTo(25 / 17, 6);
    expect(readings.daysWent).toEqual([
      { projectId: "p1", days: 4, share: 0.8 },
      { projectId: "p2", days: 1, share: 0.2 },
    ]);
    expect(readings.teamWeekDays.at(-1)).toBe(4);
    expect(readings.reallyWorkedOnByWeek).toHaveLength(12);
    expect(teamReadings([]).reallyWorkedOn).toBeNull();
  });

  it("applies a saved view: filter, order and groups", () => {
    const rows = teamRows(inputs, columns, [], {});
    const groups = applyGrouping(rows, {
      id: "g",
      name: "Busy",
      filter: "eventsTotal > 0",
      sort: [{ key: "daysWorked", direction: "asc" }],
      groupBy: "column:c2",
    });
    expect(
      groups.map((g) => [g.group, g.rows.map((r) => r.project.id)]),
    ).toEqual([
      ["No", ["p2"]],
      ["Yes", ["p1"]],
    ]);
    expect(
      applyGrouping(rows, {
        id: "g",
        name: "By name",
        filter: null,
        sort: [{ key: "name", direction: "desc" }],
        groupBy: null,
      })[0]!.rows.map((r) => r.project.name),
    ).toEqual(["Loom", "Kiln"]);
    // A filter that no longer parses shows nothing rather than everything.
    expect(
      applyGrouping(rows, {
        id: "g",
        name: "Broken",
        filter: "nope(",
        sort: [],
        groupBy: null,
      })[0]!.rows,
    ).toEqual([]);
  });
});

describe("who may do what with a team", () => {
  const owner = { role: "owner" as const };
  const member = { role: "member" as const };
  const agent = (
    scopes: ActorGrant["scopes"],
    projectIds: string[] | null = null,
  ): ActorGrant => ({
    actor: { kind: "agent", keyId: "k1", holderId: "bo", label: "Koda" },
    principalId: "bo",
    scopes,
    projectIds,
  });
  const refused = (run: () => void, code: string) => {
    expect(run).toThrow(RecordRuleBroken);
    try {
      run();
    } catch (error) {
      expect((error as RecordRuleBroken).code).toBe(code);
    }
  };

  it("lets a member read, write values and save views, and an owner do the rest", () => {
    const bo = personGrant("bo");
    for (const action of ["read", "write", "group"] as const) {
      expect(() => authorizeTeam(bo, member, action)).not.toThrow();
    }
    refused(() => authorizeTeam(bo, member, "define"), "forbidden");
    refused(() => authorizeTeam(bo, member, "manage"), "forbidden");
    expect(() => authorizeTeam(bo, owner, "manage")).not.toThrow();
    refused(() => authorizeTeam(bo, null, "read"), "not-found");
  });

  it("lets an agent with the team scope read and write values, and nothing else", () => {
    expect(() => authorizeTeam(agent(["team"]), member, "read")).not.toThrow();
    expect(() => authorizeTeam(agent(["team"]), owner, "write")).not.toThrow();
    for (const action of ["group", "define", "manage"] as const) {
      refused(() => authorizeTeam(agent(["team"]), owner, action), "forbidden");
    }
    refused(
      () => authorizeTeam(agent(["read", "record", "sources"]), owner, "read"),
      "forbidden",
    );
    // A key limited to some projects reads (and writes) only their rows (12/15).
    expect(() =>
      authorizeTeam(agent(["team"], ["p1"]), owner, "read"),
    ).not.toThrow();
    refused(() => authorizeTeam(agent(["team"]), null, "read"), "not-found");
  });
});
