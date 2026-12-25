import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { RECORD_COLLECTIONS } from "@/projectRecord/collectionsStore";
import { RecordRuleBroken } from "@/projectRecord/core";
import {
  attachSource,
  changeProjectMembers,
  createProject,
  deleteProject,
  leaveProjectRecords,
  mintAgentKey,
  personGrant,
  recordEvents,
  sourceAdapterGrant,
  verifyAgentKey,
} from "@/projectRecord/store";
import {
  createTeam,
  departTeams,
  deleteTeam,
  joinLinkOf,
  joinPreview,
  joinTeam,
  leaveTeam,
  makeInvite,
  membershipOf,
  pendingInvites,
  revokeInvite,
  setJoinLink,
  setMemberRole,
  teamMembers,
} from "@/teams/store";
import {
  defineColumn,
  listTeams,
  moveProjectIn,
  readTeamTable,
  removeColumn,
  saveGrouping,
  takeProjectOut,
  writeValue,
} from "@/teams/tableStore";

/**
 * Teams against the real emulator: the two ways in, what a member and their
 * agent may do, the table and its readings, and that leaving, removal,
 * account deletion and deleting the team each withdraw what they should and
 * never touch a member's own project.
 */

let db: Firestore;
const NOW = new Date(Date.UTC(2026, 11, 14, 17));
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 86_400_000 - 3_600_000);

beforeAll(() => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-teams"),
  );
});
afterAll(async () => {
  await db.terminate();
});

async function rejected(work: Promise<unknown>, code: string) {
  await expect(work).rejects.toBeInstanceOf(RecordRuleBroken);
  await expect(work).rejects.toMatchObject({ code });
}

/** A project with a repo whose commits landed on the given days. */
async function projectWithCommits(
  uid: string,
  name: string,
  days: readonly number[],
) {
  const owner = personGrant(uid);
  // The repo sits under the GitHub account they signed in with, so it is theirs.
  await db.collection("users").doc(uid).set({ githubLogin: uid });
  const project = await createProject(
    db,
    owner,
    { name, line: "", status: "active" },
    NOW,
  );
  const source = await attachSource(
    db,
    owner,
    project.id,
    {
      kind: "repo",
      ref: `${uid}/${name.toLowerCase()}-${project.id.slice(0, 6)}`,
      countsPublicly: true,
    },
    NOW,
  );
  if (days.length) {
    await recordEvents(
      db,
      sourceAdapterGrant(uid, project.id, source.id, "github"),
      project.id,
      days.map((day, i) => ({
        clientId: `c-${day}-${i}`,
        kind: "commit" as const,
        title: `Commit ${i}`,
        at: daysAgo(day).toISOString(),
        sourceId: source.id,
      })),
      NOW,
    );
  }
  return project;
}

async function teamOf(owner: string, ...others: string[]) {
  const team = await createTeam(db, owner, "Studio", NOW);
  for (const uid of others) {
    const { token } = await makeInvite(db, owner, team.id, uid, NOW);
    await joinTeam(db, uid, token, NOW);
  }
  return team;
}

describe("joining a team", () => {
  it("takes the person's own yes to an invite, once, before it runs out", async () => {
    const team = await createTeam(db, "t-ana", "Kiln Studio", NOW);
    const { token, invite } = await makeInvite(db, "t-ana", team.id, "Bo", NOW);
    // An invite is not a membership.
    expect(await membershipOf(db, team.id, "t-bo")).toBeNull();
    expect(await joinPreview(db, "t-bo", token, NOW)).toEqual({
      teamId: team.id,
      name: "Kiln Studio",
      on: false,
    });
    expect(
      (await pendingInvites(db, "t-ana", team.id, NOW)).map((i) => i.id),
    ).toEqual([invite.id]);
    expect(await joinTeam(db, "t-bo", token, NOW)).toEqual({
      teamId: team.id,
      role: "member",
    });
    // Used once: nobody else gets on with it.
    await rejected(joinTeam(db, "t-cy", token, NOW), "not-found");
    // One that ran out, or was taken back, lets nobody on.
    const late = await makeInvite(db, "t-ana", team.id, "", NOW);
    await rejected(
      joinTeam(
        db,
        "t-cy",
        late.token,
        new Date(NOW.getTime() + 15 * 86_400_000),
      ),
      "not-found",
    );
    const back = await makeInvite(db, "t-ana", team.id, "", NOW);
    await revokeInvite(db, "t-ana", team.id, back.invite.id);
    await rejected(joinTeam(db, "t-cy", back.token, NOW), "not-found");
    // Only an owner invites.
    await rejected(makeInvite(db, "t-bo", team.id, "", NOW), "forbidden");
    await rejected(makeInvite(db, "t-zed", team.id, "", NOW), "not-found");
  });

  it("lets anyone with the join link on, until an owner turns it off", async () => {
    const team = await createTeam(db, "t-ana", "Open Studio", NOW);
    expect(await joinLinkOf(db, "t-ana", team.id)).toBeNull();
    const first = await setJoinLink(db, "t-ana", team.id, true, NOW);
    expect(first).toMatch(/^[\w-]{32}$/u);
    await joinTeam(db, "t-bo", first!, NOW);
    await joinTeam(db, "t-cy", first!, NOW);
    expect((await teamMembers(team.id, db)).map((m) => m.uid).sort()).toEqual([
      "t-ana",
      "t-bo",
      "t-cy",
    ]);
    // Members never see the link; only its owners do.
    expect(
      JSON.stringify(
        await readTeamTable(db, personGrant("t-bo"), team.id, NOW),
      ),
    ).not.toContain(first!);
    await rejected(joinLinkOf(db, "t-bo", team.id), "forbidden");
    // Turning it on again ends the old link; off ends it at once.
    const second = await setJoinLink(db, "t-ana", team.id, true, NOW);
    await rejected(joinTeam(db, "t-di", first!, NOW), "not-found");
    await setJoinLink(db, "t-ana", team.id, false, NOW);
    await rejected(joinTeam(db, "t-di", second!, NOW), "not-found");
    await rejected(setJoinLink(db, "t-bo", team.id, true, NOW), "forbidden");
  });
});

describe("a team's table", () => {
  it("reads its projects' measures and the team's, writes values as theirs, and computes formulas", async () => {
    const team = await teamOf("t-ana", "t-bo");
    const kiln = await projectWithCommits("t-ana", "Kiln", [0, 1, 2, 3, 9]);
    const loom = await projectWithCommits("t-bo", "Loom", [0, 1]);
    // Only an owner of the project, on the team, puts it in.
    await rejected(
      moveProjectIn(db, personGrant("t-bo"), team.id, kiln.id, NOW),
      "not-found",
    );
    await moveProjectIn(db, personGrant("t-ana"), team.id, kiln.id, NOW);
    await moveProjectIn(db, personGrant("t-bo"), team.id, loom.id, NOW);
    // One team at a time.
    const other = await createTeam(db, "t-ana", "Other", NOW);
    await rejected(
      moveProjectIn(db, personGrant("t-ana"), other.id, kiln.id, NOW),
      "conflict",
    );

    const notes = await defineColumn(db, personGrant("t-ana"), team.id, {
      name: "Next demo",
      kind: "value",
      valueType: "text",
    });
    const busy = await defineColumn(db, personGrant("t-ana"), team.id, {
      name: "Busy",
      kind: "formula",
      formula: "daysWorked >= 3",
    });
    // Columns are an owner's; a formula that doesn't parse says why.
    await rejected(
      defineColumn(db, personGrant("t-bo"), team.id, {
        name: "x",
        kind: "formula",
        formula: "1",
      }),
      "forbidden",
    );
    await expect(
      defineColumn(db, personGrant("t-ana"), team.id, {
        name: "x",
        kind: "formula",
        formula: "process.exit()",
      }),
    ).rejects.toThrow(/formula: "\." isn't part of a formula/u);

    // Bo's agent, with the team scope, writes a value as Bo's agent.
    const { token } = await mintAgentKey(
      db,
      "t-bo",
      { label: "Koda", scopes: ["read", "team"], projectIds: null },
      NOW,
    );
    const agent = (await verifyAgentKey(db, token, NOW))!;
    const written = await writeValue(
      db,
      agent,
      team.id,
      { columnId: notes.id, projectId: kiln.id, value: "Friday" },
      NOW,
    );
    expect(written?.by).toMatchObject({
      kind: "agent",
      uid: "t-bo",
      label: "Koda",
    });
    await rejected(
      writeValue(
        db,
        agent,
        team.id,
        { columnId: notes.id, projectId: kiln.id, value: 4 },
        NOW,
      ),
      "invalid",
    );
    await rejected(
      writeValue(
        db,
        agent,
        team.id,
        { columnId: busy.id, projectId: kiln.id, value: "yes" },
        NOW,
      ),
      "invalid",
    );
    // A key never changes the team or who is on it.
    await rejected(
      defineColumn(db, agent, team.id, {
        name: "y",
        kind: "value",
        valueType: "number",
      }),
      "forbidden",
    );
    // A key without the team scope reads no team.
    const plain = (await verifyAgentKey(
      db,
      (
        await mintAgentKey(
          db,
          "t-bo",
          { label: "Old", scopes: ["read", "record"], projectIds: null },
          NOW,
        )
      ).token,
      NOW,
    ))!;
    await rejected(readTeamTable(db, plain, team.id, NOW), "forbidden");
    expect(await listTeams(db, plain)).toEqual([]);
    const limited = (await verifyAgentKey(
      db,
      (
        await mintAgentKey(
          db,
          "t-bo",
          { label: "Narrow", scopes: ["team"], projectIds: [loom.id] },
          NOW,
        )
      ).token,
      NOW,
    ))!;
    // One limited to some projects reads only their rows.
    const narrow = await readTeamTable(db, limited, team.id, NOW);
    expect(narrow.limitedTo).toEqual([loom.id]);
    expect(narrow.rows.map((row) => row.project.id)).toEqual([loom.id]);

    const table = await readTeamTable(db, agent, team.id, NOW);
    expect(table.team).toMatchObject({ id: team.id, role: "member" });
    expect(table.people.map((p) => [p.uid, p.role])).toEqual([
      ["t-ana", "owner"],
      ["t-bo", "member"],
    ]);
    const byId = new Map(table.rows.map((row) => [row.project.id, row]));
    expect(byId.get(kiln.id)?.measures.daysWorked).toBe(5);
    expect(byId.get(loom.id)?.measures.daysWorked).toBe(2);
    expect(byId.get(kiln.id)?.cells[busy.id]).toEqual({
      kind: "formula",
      value: true,
    });
    expect(byId.get(loom.id)?.cells[busy.id]).toEqual({
      kind: "formula",
      value: false,
    });
    expect(byId.get(kiln.id)?.cells[notes.id]).toMatchObject({
      kind: "value",
      value: "Friday",
      by: { kind: "agent", label: "Koda" },
    });
    // 5 and 2 days: 1 ÷ ((5/7)² + (2/7)²).
    expect(table.readings.reallyWorkedOn).toBeCloseTo(49 / 29, 5);
    expect(table.readings.daysWent.map((d) => [d.projectId, d.days])).toEqual([
      [kiln.id, 5],
      [loom.id, 2],
    ]);
    // Nothing in the table is a number about a person.
    expect(JSON.stringify(table.readings)).not.toMatch(/t-ana|t-bo/u);

    const view = await saveGrouping(db, personGrant("t-bo"), team.id, {
      name: "Busy first",
      filter: "eventsTotal > 0",
      sort: [{ key: "daysWorked", direction: "desc" }],
      groupBy: `column:${busy.id}`,
    });
    const grouped = await readTeamTable(
      db,
      personGrant("t-ana"),
      team.id,
      NOW,
      {
        groupingId: view.id,
      },
    );
    expect(grouped.view?.groups).toEqual([
      { group: "Yes", projectIds: [kiln.id] },
      { group: "No", projectIds: [loom.id] },
    ]);
    expect(await listTeams(db, agent)).toContainEqual(
      expect.objectContaining({ id: team.id, role: "member" }),
    );

    // Removing a column takes its values and the views' use of it.
    await removeColumn(db, personGrant("t-ana"), team.id, busy.id);
    const after = await readTeamTable(db, personGrant("t-ana"), team.id, NOW);
    expect(after.groupings[0]?.groupBy).toBeNull();
    expect(after.columns.map((c) => c.id)).toEqual([notes.id]);

    // The project's owner takes it out: the team's values about it go, the project stays.
    await takeProjectOut(db, personGrant("t-ana"), team.id, kiln.id);
    const out = await readTeamTable(db, personGrant("t-ana"), team.id, NOW);
    expect(out.rows.map((row) => row.project.id)).toEqual([loom.id]);
    expect(
      (
        await db
          .collection("teamValues")
          .where("projectId", "==", kiln.id)
          .get()
      ).size,
    ).toBe(0);
    expect(
      (await db.collection(RECORD_COLLECTIONS.projects).doc(kiln.id).get())
        .exists,
    ).toBe(true);
  });
});

describe("leaving, removal, deletion", () => {
  it("withdraws a person who leaves, and their agent, and returns projects no owner on the team owns", async () => {
    const team = await teamOf("t-ana", "t-bo", "t-cy");
    const loom = await projectWithCommits("t-bo", "Loom", [1]);
    await moveProjectIn(db, personGrant("t-bo"), team.id, loom.id, NOW);
    const agent = (await verifyAgentKey(
      db,
      (
        await mintAgentKey(
          db,
          "t-bo",
          { label: "Koda", scopes: ["team"], projectIds: null },
          NOW,
        )
      ).token,
      NOW,
    ))!;
    expect((await readTeamTable(db, agent, team.id, NOW)).rows).toHaveLength(1);

    await leaveTeam(db, "t-bo", team.id, "t-bo");
    await rejected(readTeamTable(db, agent, team.id, NOW), "not-found");
    await rejected(
      readTeamTable(db, personGrant("t-bo"), team.id, NOW),
      "not-found",
    );
    // Bo's project left with Bo; Bo still owns it.
    expect(
      (await readTeamTable(db, personGrant("t-ana"), team.id, NOW)).rows,
    ).toEqual([]);
    expect(
      (await db.collection(RECORD_COLLECTIONS.teamLinks).doc(loom.id).get())
        .exists,
    ).toBe(false);

    // Removal is an owner's; a member can't take someone off.
    await rejected(leaveTeam(db, "t-cy", team.id, "t-ana"), "forbidden");
    await leaveTeam(db, "t-ana", team.id, "t-cy");
    expect(await membershipOf(db, team.id, "t-cy")).toBeNull();
    // The last owner hands it on before leaving; alone, leaving deletes it.
    await joinTeam(
      db,
      "t-di",
      (await makeInvite(db, "t-ana", team.id, "", NOW)).token,
      NOW,
    );
    await rejected(leaveTeam(db, "t-ana", team.id, "t-ana"), "invalid");
    await rejected(
      setMemberRole(db, "t-ana", team.id, "t-ana", "member"),
      "invalid",
    );
    await setMemberRole(db, "t-ana", team.id, "t-di", "owner");
    await leaveTeam(db, "t-ana", team.id, "t-ana");
    expect(await leaveTeam(db, "t-di", team.id, "t-di")).toEqual({
      teamDeleted: true,
    });
    expect((await db.collection("teams").doc(team.id).get()).exists).toBe(
      false,
    );
  });

  it("deleting the team returns every project to its owners, untouched", async () => {
    const team = await teamOf("t-ana", "t-bo");
    const kiln = await projectWithCommits("t-ana", "Kiln", [0]);
    const loom = await projectWithCommits("t-bo", "Loom", [0]);
    await moveProjectIn(db, personGrant("t-ana"), team.id, kiln.id, NOW);
    await moveProjectIn(db, personGrant("t-bo"), team.id, loom.id, NOW);
    const notes = await defineColumn(db, personGrant("t-ana"), team.id, {
      name: "Notes",
      kind: "value",
      valueType: "text",
    });
    await writeValue(
      db,
      personGrant("t-bo"),
      team.id,
      { columnId: notes.id, projectId: loom.id, value: "Demo" },
      NOW,
    );
    await rejected(deleteTeam(db, "t-bo", team.id), "forbidden");
    await deleteTeam(db, "t-ana", team.id);
    expect((await db.collection("teams").doc(team.id).get()).exists).toBe(
      false,
    );
    for (const name of ["teamMembers", "teamInvites", "teamValues"]) {
      const left = await db
        .collection(name)
        .where("teamId", "==", team.id)
        .get();
      expect(left.size).toBe(0);
    }
    expect(
      (
        await db
          .collection(RECORD_COLLECTIONS.teamLinks)
          .where("teamId", "==", team.id)
          .get()
      ).size,
    ).toBe(0);
    for (const id of [kiln.id, loom.id]) {
      expect(
        (await db.collection(RECORD_COLLECTIONS.projects).doc(id).get()).exists,
      ).toBe(true);
    }
  });

  it("deleting a project takes it out of its team", async () => {
    const team = await teamOf("t-ana");
    const kiln = await projectWithCommits("t-ana", "Kiln", []);
    await moveProjectIn(db, personGrant("t-ana"), team.id, kiln.id, NOW);
    await deleteProject(db, personGrant("t-ana"), kiln.id);
    expect(
      (await db.collection(RECORD_COLLECTIONS.teamLinks).doc(kiln.id).get())
        .exists,
    ).toBe(false);
    expect(
      (await readTeamTable(db, personGrant("t-ana"), team.id, NOW)).rows,
    ).toEqual([]);
  });

  it("a deleted account hands on a team it alone owned and takes its projects back out", async () => {
    const team = await teamOf("t-eve", "t-fay");
    const shared = await projectWithCommits("t-eve", "Shared", [0]);
    await changeProjectMembers(
      db,
      personGrant("t-eve"),
      shared.id,
      { add: { "t-fay": "owner" } },
      NOW,
    );
    const mine = await projectWithCommits("t-eve", "Mine", [0]);
    await moveProjectIn(db, personGrant("t-eve"), team.id, shared.id, NOW);
    await moveProjectIn(db, personGrant("t-eve"), team.id, mine.id, NOW);
    const alone = await createTeam(db, "t-eve", "Solo", NOW);
    const link = await setJoinLink(db, "t-eve", team.id, true, NOW);

    // As the deletion workflow runs it: the record first, then teams.
    await leaveProjectRecords(db, "t-eve", NOW);
    expect(await departTeams(db, "t-eve")).toEqual({
      teamsLeft: 1,
      teamsDeleted: 1,
    });
    expect(await membershipOf(db, team.id, "t-fay")).toMatchObject({
      role: "owner",
    });
    expect(await membershipOf(db, team.id, "t-eve")).toBeNull();
    // The join link Eve turned on went off with her.
    expect(await joinLinkOf(db, "t-fay", team.id)).toBeNull();
    await rejected(joinTeam(db, "t-gus", link!, NOW), "not-found");
    expect((await db.collection("teams").doc(alone.id).get()).exists).toBe(
      false,
    );
    // Fay still owns Shared, so it stays; Eve's own project left the team.
    const table = await readTeamTable(db, personGrant("t-fay"), team.id, NOW);
    expect(table.rows.map((row) => row.project.id)).toEqual([shared.id]);
  });
});
