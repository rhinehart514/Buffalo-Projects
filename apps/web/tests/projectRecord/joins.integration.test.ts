import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { RECORD_COLLECTIONS } from "@/projectRecord/collectionsStore";
import { RecordRuleBroken } from "@/projectRecord/core";
import {
  answerJoin,
  askToJoin,
  joinStateByLink,
  readJoinAsks,
} from "@/projectRecord/joins";
import { turnOffShareLink, turnOnShareLink } from "@/projectRecord/shareLinks";
import {
  createProject,
  leaveProjectRecords,
  loadProject,
  mintAgentKey,
  personGrant,
  verifyAgentKey,
} from "@/projectRecord/store";

/** Joining a project takes two yeses: theirs, by the link, and an owner's. */

let db: Firestore;
const jo = personGrant("j-jo");
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 8, 12, minutes));

beforeAll(() => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-joins"),
  );
});
afterAll(async () => {
  await db.terminate();
});

async function sentProject(name: string) {
  const project = await createProject(
    db,
    jo,
    { name, line: "", status: "active" },
    at(0),
  );
  const link = await turnOnShareLink(db, jo, project.id, at(0));
  return { project, link };
}

async function rejected(work: Promise<unknown>, code: string) {
  await expect(work).rejects.toBeInstanceOf(RecordRuleBroken);
  await expect(work).rejects.toMatchObject({ code });
}

describe("joining a project", () => {
  it("puts someone on as an equal owner only after an owner says yes", async () => {
    const { project, link } = await sentProject("Kiln");
    expect(await joinStateByLink(db, "j-nia", link)).toBe("can-ask");
    expect(await askToJoin(db, "j-nia", link, at(1))).toBe("asked");
    // Asking is not joining.
    expect(
      (await loadProject(db, project.id)).members["j-nia"],
    ).toBeUndefined();
    expect(await joinStateByLink(db, "j-nia", link)).toBe("asked");

    const waiting = await readJoinAsks(db, jo, project.id);
    expect(waiting.asks.map((a) => a.uid)).toEqual(["j-nia"]);

    expect(await answerJoin(db, jo, project.id, "j-nia", true, at(2))).toBe(
      "joined",
    );
    const after = await loadProject(db, project.id);
    expect(after.members["j-nia"]).toBe("owner");
    expect(await joinStateByLink(db, "j-nia", link)).toBe("on");
    expect((await readJoinAsks(db, jo, project.id)).asks).toEqual([]);
  });

  it("tells the owners about the ask, and nobody about their own move", async () => {
    const { link } = await sentProject("Loom");
    await askToJoin(db, "j-ray", link, at(3));
    const owners = await db
      .collection(RECORD_COLLECTIONS.signals)
      .where("recipient", "==", "p:j-jo")
      .where("kind", "==", "join-asked")
      .get();
    expect(owners.size).toBeGreaterThan(0);
    const self = await db
      .collection(RECORD_COLLECTIONS.signals)
      .where("recipient", "==", "p:j-ray")
      .get();
    expect(self.size).toBe(0);
  });

  it("asks once, and a no leaves them off and free to ask again", async () => {
    const { project, link } = await sentProject("Forge");
    await askToJoin(db, "j-sam", link, at(4));
    expect(await askToJoin(db, "j-sam", link, at(5))).toBe("asked");
    expect((await readJoinAsks(db, jo, project.id)).asks).toHaveLength(1);
    expect(await answerJoin(db, jo, project.id, "j-sam", false, at(6))).toBe(
      "declined",
    );
    expect(
      (await loadProject(db, project.id)).members["j-sam"],
    ).toBeUndefined();
    expect(await joinStateByLink(db, "j-sam", link)).toBe("can-ask");
  });

  it("needs a live link to ask", async () => {
    const { project, link } = await sentProject("Anvil");
    await turnOffShareLink(db, jo, project.id);
    await rejected(askToJoin(db, "j-ann", link, at(7)), "not-found");
  });

  it("lets only someone on the project answer, never the asker", async () => {
    const { project, link } = await sentProject("Lathe");
    await askToJoin(db, "j-kim", link, at(8));
    await rejected(
      answerJoin(db, personGrant("j-kim"), project.id, "j-kim", true, at(9)),
      "forbidden",
    );
    await rejected(
      readJoinAsks(db, personGrant("j-kim"), project.id),
      "not-found",
    );
  });

  it("shows an owner's agent who asked, but only a person says yes", async () => {
    const { project, link } = await sentProject("Bellows");
    await askToJoin(db, "j-max", link, at(12));
    const { token } = await mintAgentKey(
      db,
      "j-jo",
      { label: "helper", scopes: ["read", "loops"], projectIds: null },
      at(12),
    );
    const agent = await verifyAgentKey(db, token, at(12));
    if (!agent) {
      throw new Error("key did not verify");
    }
    const read = await readJoinAsks(db, agent, project.id);
    expect(read.asks.map((a) => a.uid)).toEqual(["j-max"]);
    await rejected(
      answerJoin(db, agent, project.id, "j-max", true, at(13)),
      "forbidden",
    );
  });

  it("tells the owners again when someone asks again after a no", async () => {
    const { project, link } = await sentProject("Crucible");
    const told = () =>
      db
        .collection(RECORD_COLLECTIONS.signals)
        .where("recipient", "==", "p:j-jo")
        .where("kind", "==", "join-asked")
        .where("projectId", "==", project.id)
        .get();
    await askToJoin(db, "j-ivy", link, at(14));
    await answerJoin(db, jo, project.id, "j-ivy", false, at(15));
    await askToJoin(db, "j-ivy", link, at(16));
    expect((await told()).size).toBe(2);
  });

  it("drops an ask when the account that made it is deleted", async () => {
    const { project, link } = await sentProject("Press");
    await askToJoin(db, "j-lee", link, at(10));
    await leaveProjectRecords(db, "j-lee", at(11));
    expect((await readJoinAsks(db, jo, project.id)).asks).toEqual([]);
  });
});
