// @vitest-environment node
import { recordProjectSchema } from "@buffalo/schema";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readTeamNames, readTeamTable } from "./tableStore";

import * as builders from "@/builders/service";
import type { ActorGrant } from "@/projectRecord/core";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const { getBuilders } = builders;

const NOW = new Date("2026-12-14T17:00:00Z");
const at = (n: number) =>
  new Date(Date.UTC(2026, 11, 1, 0, 0, n)).toISOString();
const person = (uid: string): ActorGrant => ({
  actor: { kind: "person", id: uid },
  principalId: uid,
  scopes: "person",
  projectIds: null,
});
const agent = (
  scopes: Exclude<ActorGrant["scopes"], "person">,
  projectIds: readonly string[] | null,
): ActorGrant => ({
  actor: { kind: "agent", keyId: "k1", holderId: "ana", label: "Koda" },
  principalId: "ana",
  scopes,
  projectIds,
});

let fixture: ReturnType<typeof createFirestoreFixture>;

function project(id: string, members: Record<string, string>, linked: number) {
  fixture.seed(
    `projectRecords/${id}`,
    recordProjectSchema.parse({
      id,
      name: `Project ${id}`,
      status: "active",
      visibility: "private",
      members,
      memberIds: Object.keys(members),
      createdAt: at(0),
      createdBy: { kind: "person", id: "ana" },
      updatedAt: at(0),
      revision: 1,
    }),
  );
  fixture.seed(`recordTeamLinks/${id}`, {
    projectId: id,
    teamId: "t1",
    linkedAt: at(linked),
    granted: Object.keys(members).filter((uid) => members[uid] !== "owner"),
  });
}

beforeEach(() => {
  fixture = createFirestoreFixture();
  vi.spyOn(builders, "getBuilders").mockImplementation((uids) =>
    getBuilders(uids, fixture.db),
  );
  fixture.seed("teams/t1", {
    name: "Studio",
    createdAt: at(0),
    organizationId: null,
  });
  // Joined in the other order from their ids; Cy's builder record is malformed.
  ["cy", "bo", "ana"].forEach((uid, i) =>
    fixture.seed(`teamMembers/t1_${uid}`, {
      teamId: "t1",
      uid,
      role: uid === "ana" ? "owner" : "member",
      joinedAt: at(i),
    }),
  );
  fixture.seed("builders/ana", { name: "Ana Ruiz" });
  fixture.seed("builders/bo", { name: "Bo Lang" });
  fixture.seed("builders/cy", { name: 42 });
});

afterEach(() => vi.restoreAllMocks());

const everyone = { ana: "owner", bo: "contributor", cy: "contributor" };

describe("a team's names, for the Projects board", () => {
  it("are the table's own people and projects, in its order", async () => {
    project("p1", everyone, 2);
    project("p2", everyone, 1);
    for (const grant of [
      person("ana"),
      person("bo"),
      agent(["team"], null),
      agent(["team"], ["p1"]),
    ]) {
      const table = await readTeamTable(fixture.db, grant, "t1", NOW);
      expect(await readTeamNames(fixture.db, grant, "t1", NOW)).toEqual({
        people: table.people.map(({ uid, name }) => ({ uid, name })),
        rows: table.rows.map((row) => ({ project: { id: row.project.id } })),
      });
    }
    const names = await readTeamNames(fixture.db, person("bo"), "t1", NOW);
    expect(names).toEqual({
      people: [
        { uid: "cy", name: "Someone" },
        { uid: "bo", name: "Bo Lang" },
        { uid: "ana", name: "Ana Ruiz" },
      ],
      rows: [{ project: { id: "p2" } }, { project: { id: "p1" } }],
    });
  });

  it("are refused to whoever the table is refused to", async () => {
    project("p1", everyone, 1);
    for (const [grant, code] of [
      [person("zed"), "not-found"],
      [agent(["read", "record"], null), "forbidden"],
    ] as const) {
      for (const read of [readTeamTable, readTeamNames]) {
        await expect(read(fixture.db, grant, "t1", NOW)).rejects.toMatchObject({
          code,
        });
      }
    }
    await expect(
      readTeamNames(fixture.db, person("ana"), "gone", NOW),
    ).rejects.toMatchObject({ code: "not-found" });
  });

  it("take the same few round trips however many projects the team has", async () => {
    const tripsFor = async (count: number) => {
      for (let i = 0; i < count; i += 1) {
        project(`p${i}`, everyone, i);
      }
      const before = fixture.trips();
      const { rows } = await readTeamNames(
        fixture.db,
        person("ana"),
        "t1",
        NOW,
      );
      expect(rows).toHaveLength(count);
      return fixture.trips() - before;
    };
    // Membership, the team, its people, their names, its links, its projects.
    expect(await tripsFor(2)).toBe(6);
    expect(await tripsFor(50)).toBe(6);
  });

  it("give a project back when no owner of it is on the team, and add a missing teammate, as the table does", async () => {
    project("p1", everyone, 1);
    project("left", { zed: "owner", bo: "contributor" }, 2);
    project("half", { ana: "owner" }, 3);
    fixture.seed("recordTeamLinks/gone", {
      projectId: "gone",
      teamId: "t1",
      linkedAt: at(4),
      granted: [],
    });
    const { rows } = await readTeamNames(fixture.db, person("ana"), "t1", NOW);
    expect(rows.map((row) => row.project.id)).toEqual(["p1", "half"]);
    expect(fixture.values.has("recordTeamLinks/left")).toBe(false);
    expect(fixture.values.has("recordTeamLinks/gone")).toBe(false);
    // Bo was on it only through the team.
    expect(fixture.values.get("projectRecords/left")).toMatchObject({
      members: { zed: "owner" },
    });
    expect(fixture.values.get("projectRecords/half")).toMatchObject({
      members: everyone,
    });
  });

  it("leave a full project alone when the team has more people than it can hold", async () => {
    const team = Array.from(
      { length: 25 },
      (_, i) => `u${String(i).padStart(2, "0")}`,
    );
    team.forEach((uid, i) =>
      fixture.seed(`teamMembers/t1_${uid}`, {
        teamId: "t1",
        uid,
        role: "member",
        joinedAt: at(10 + i),
      }),
    );
    const placed = team.slice(0, 19).map((uid) => [uid, "contributor"]);
    project("p1", { ana: "owner", ...Object.fromEntries(placed) }, 1);
    const run = vi.spyOn(fixture.db, "runTransaction");
    await readTeamNames(fixture.db, person("ana"), "t1", NOW);
    expect(run).not.toHaveBeenCalled();
    // Someone the team put there who has since left it still comes off.
    fixture.values.delete("teamMembers/t1_u00");
    await readTeamNames(fixture.db, person("ana"), "t1", NOW);
    expect(run).toHaveBeenCalled();
    const { members: after } = recordProjectSchema.parse(
      fixture.values.get("projectRecords/p1"),
    );
    expect(after).not.toHaveProperty("u00");
    expect(Object.keys(after)).toHaveLength(20);
  });
});
