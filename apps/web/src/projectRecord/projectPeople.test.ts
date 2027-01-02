import { describe, expect, it } from "vitest";

import { answerJoin, askToJoin, readJoinAsks } from "./joins";
import {
  projectForShareLink,
  shareLinkOf,
  turnOnShareLink,
} from "./shareLinks";
import {
  changeProjectMembers,
  createProject,
  deleteProject,
  leaveProjectRecords,
  loadProject,
  mintAgentKey,
  personGrant,
  readBrief,
  recordEvents,
  verifyAgentKey,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

// Ana starts a project. Ben, then Cleo, come in by its link: owners, who can
// work on everything. Only the one who started it takes someone off it or
// deletes it; anyone leaves; and it always has someone who can.

const at = (minute: number) => new Date(Date.UTC(2027, 0, 1, 12, minute));
const ana = personGrant("ana");
const ben = personGrant("ben");
const cleo = personGrant("cleo");

async function world() {
  const fixture = createFirestoreFixture();
  const { db } = fixture;
  const { id } = await createProject(
    db,
    ana,
    { name: "Hot sauce", line: "", status: "active" },
    at(0),
  );
  const link = await turnOnShareLink(db, ana, id, at(0));
  const join = async (uid: string, minute: number) => {
    await askToJoin(db, uid, link, at(minute));
    await answerJoin(db, ana, id, uid, true, at(minute));
  };
  await join("ben", 1);
  await join("cleo", 2);
  const starter = async (grant = ana) =>
    (await readJoinAsks(db, grant, id)).people.find((one) => one.starter)?.uid;
  const gone = { remove: ["ana"] };
  return { ...fixture, id, link, join, starter, gone };
}

describe("someone let in by a project's link", () => {
  it("can't delete the project, or take anyone else off it", async () => {
    const { db, id, gone } = await world();
    await expect(deleteProject(db, ben, id)).rejects.toMatchObject({
      code: "forbidden",
    });
    await expect(
      changeProjectMembers(db, ben, id, gone, at(3)),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      changeProjectMembers(db, ben, id, { remove: ["ben", "cleo"] }, at(3)),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      changeProjectMembers(db, ben, id, { add: { ana: "viewer" } }, at(3)),
    ).rejects.toMatchObject({ code: "forbidden" });
    expect(Object.keys((await loadProject(db, id)).members).sort()).toEqual([
      "ana",
      "ben",
      "cleo",
    ]);
  });

  it("is taken off by the one who started it, and so are their agents, at once", async () => {
    const { db, id } = await world();
    const { token } = await mintAgentKey(
      db,
      "ben",
      { label: "helper", scopes: ["read", "record"], projectIds: [id] },
      at(3),
    );
    const agent = (await verifyAgentKey(db, token, at(3)))!;
    const note = { clientId: "n1", kind: "note" as const, title: "Hi" };
    await recordEvents(db, agent, id, [note], at(3));

    await changeProjectMembers(db, ana, id, { remove: ["ben"] }, at(4));
    for (const grant of [ben, agent]) {
      await expect(readBrief(db, grant, id, at(5))).rejects.toMatchObject({
        code: "not-found",
      });
      await expect(
        recordEvents(db, grant, id, [{ ...note, clientId: "n2" }], at(5)),
      ).rejects.toMatchObject({ code: "not-found" });
    }
  });

  it("takes the project link they sent with them, and nobody else's", async () => {
    const { db, id, link } = await world();
    await changeProjectMembers(db, ana, id, { remove: ["cleo"] }, at(3));
    expect(await projectForShareLink(db, link)).not.toBeNull();

    const own = await world();
    own.values.delete(`recordShareLinks/${own.link}`);
    const sent = await turnOnShareLink(own.db, ben, own.id, at(3));
    await changeProjectMembers(own.db, ana, own.id, { remove: ["ben"] }, at(4));
    expect(await projectForShareLink(own.db, sent)).toBeNull();
    expect(await shareLinkOf(own.db, ana, own.id)).toBeNull();
  });

  it("leaves on their own", async () => {
    const { db, id } = await world();
    await changeProjectMembers(db, cleo, id, { remove: ["cleo"] }, at(3));
    expect((await loadProject(db, id)).memberIds).toEqual(["ana", "ben"]);
  });
});

describe("whoever started it", () => {
  it("passes it on by leaving, and coming back doesn't take it over again", async () => {
    const { db, id, starter, gone } = await world();
    expect(await starter()).toBe("ana");
    await changeProjectMembers(db, ana, id, gone, at(3));
    expect(await starter(ben)).toBe("ben");

    await changeProjectMembers(db, ben, id, { add: { ana: "owner" } }, at(4));
    expect(await starter(ben)).toBe("ben");
    await expect(deleteProject(db, ana, id)).rejects.toMatchObject({
      code: "forbidden",
    });
    await changeProjectMembers(db, ben, id, { remove: ["ben"] }, at(5));
    expect(await starter(cleo)).toBe("cleo");
  });

  it("passes it on when their account goes", async () => {
    const { db, id, starter, values } = await world();
    await leaveProjectRecords(db, "ana", at(3));
    expect(await starter(ben)).toBe("ben");
    await leaveProjectRecords(db, "ben", at(4));
    expect(await starter(cleo)).toBe("cleo");
    await deleteProject(db, cleo, id);
    expect([...values.keys()].filter((path) => path.includes(id))).toEqual([]);
  });

  it("is the one on it longest when an import or a tool made it", async () => {
    const { id, starter, values } = await world();
    const path = `projectRecords/${id}`;
    values.set(path, {
      ...values.get(path),
      createdBy: { kind: "system", job: "import" },
    });
    expect(await starter()).toBe("ana");
  });

  it("can't leave a project nobody else owns", async () => {
    const { db } = createFirestoreFixture();
    const { id } = await createProject(
      db,
      ana,
      { name: "Solo", line: "", status: "active" },
      at(0),
    );
    await expect(
      changeProjectMembers(db, ana, id, { remove: ["ana"] }, at(1)),
    ).rejects.toMatchObject({ code: "conflict" });
  });
});

describe("a project its people put in a team", () => {
  const teamed = async (onTeam: readonly string[]) => {
    const all = await world();
    const { db, id, seed } = all;
    await changeProjectMembers(
      db,
      ana,
      id,
      { add: { dana: "contributor" } },
      at(3),
    );
    for (const uid of onTeam) {
      seed(`teamMembers/t1_${uid}`, { teamId: "t1", uid, role: "member" });
    }
    seed(`recordTeamLinks/${id}`, {
      projectId: id,
      teamId: "t1",
      linkedAt: at(3).toISOString(),
      granted: ["dana"],
    });
    seed(`teamValues/t1_c_${id}`, { teamId: "t1", projectId: id });
    return all;
  };

  it("still lets whoever started it take someone off when they can't see the team", async () => {
    for (const uid of ["ben", "dana"]) {
      const { db, id, values } = await teamed(["ben", "dana"]);
      await changeProjectMembers(db, ana, id, { remove: [uid] }, at(4));
      // Out of the team, so nothing puts them back; and who it had put on goes.
      expect(Object.keys((await loadProject(db, id)).members).sort()).toEqual(
        ["ana", "ben", "cleo"].filter((one) => one !== uid),
      );
      expect(values.has(`recordTeamLinks/${id}`)).toBe(false);
      expect(values.has(`teamValues/t1_c_${id}`)).toBe(false);
    }
  });

  it("shows whoever started it everyone who can read it, the team's people too", async () => {
    const { db, id } = await teamed(["ben", "dana"]);
    const { people } = await readJoinAsks(db, ana, id);
    expect(people.map(({ uid, role }) => [uid, role])).toEqual([
      ["ana", "owner"],
      ["ben", "owner"],
      ["cleo", "owner"],
      ["dana", "contributor"],
    ]);
  });

  it("stays in the team when the person named isn't on the project", async () => {
    const { db, id, values } = await teamed(["ben", "dana", "eli"]);
    await changeProjectMembers(db, ana, id, { remove: ["eli"] }, at(4)).catch(
      () => undefined,
    );
    expect(values.has(`recordTeamLinks/${id}`)).toBe(true);
    expect(values.has(`teamValues/t1_c_${id}`)).toBe(true);
  });

  it("stays in the team when they are on it, or when the person taken off isn't", async () => {
    const on = await teamed(["ana", "ben", "dana"]);
    await expect(
      changeProjectMembers(on.db, ana, on.id, { remove: ["ben"] }, at(4)),
    ).rejects.toMatchObject({ code: "conflict" });
    const off = await teamed(["ben", "dana"]);
    await changeProjectMembers(
      off.db,
      ana,
      off.id,
      { remove: ["cleo"] },
      at(4),
    );
    for (const { values, id } of [on, off]) {
      expect(values.has(`recordTeamLinks/${id}`)).toBe(true);
    }
    expect((await loadProject(off.db, off.id)).members["dana"]).toBe(
      "contributor",
    );
  });
});
