import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { RECORD_COLLECTIONS } from "@/projectRecord/collectionsStore";
import { askToJoin } from "@/projectRecord/joins";
import { readOwnedProjects } from "@/projectRecord/owned";
import {
  projectForShareLink,
  recordShareLinkOpen,
  shareLinkOf,
  turnOffShareLink,
  turnOnShareLink,
} from "@/projectRecord/shareLinks";
import { changeSharedBoard } from "@/projectRecord/sharedBoardsStore";
import {
  actOnLoop,
  changeProjectMembers,
  createProject,
  deleteProject,
  leaveProjectRecords,
  loadProject,
  mintAgentKey,
  personGrant,
  readBrief,
  readPortfolio,
  recordEvents,
  verifyAgentKey,
} from "@/projectRecord/store";

/**
 * The records the next release stores (a contributor granted through a
 * board, a request's review snapshot, a one-result link), read and cleaned up
 * by this release on real Firestore: its queries, transactions and recursive
 * deletes, which the unit fixture only imitates (rollbackCompat.test.ts).
 */

let db: Firestore;
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 12, 15, minutes));

beforeAll(() => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-rollback"),
  );
});
afterAll(async () => {
  await db.terminate();
});

async function launched(prefix: string) {
  const owner = personGrant(`${prefix}-owner`);
  const contributor = personGrant(`${prefix}-cam`);
  const { id } = await createProject(
    db,
    owner,
    { name: "Seeded", line: "", status: "active" },
    at(0),
  );
  await changeProjectMembers(
    db,
    owner,
    id,
    { add: { [`${prefix}-vic`]: "viewer" } },
    at(1),
  );
  const { boardId } = await changeSharedBoard(
    db,
    owner.principalId,
    { action: "create", name: "Team", projectIds: [id] },
    at(1),
  );
  const { token } = await changeSharedBoard(
    db,
    owner.principalId,
    {
      action: "invite",
      boardId,
      role: "editor",
      grants: [{ projectId: id, role: "contributor" }],
    },
    at(1),
  );
  await changeSharedBoard(
    db,
    contributor.principalId,
    { action: "accept", token: token! },
    at(1),
  );
  const minted = await mintAgentKey(
    db,
    owner.principalId,
    { label: "helper", scopes: ["read", "record", "loops"], projectIds: [id] },
    at(1),
  );
  const agent = (await verifyAgentKey(db, minted.token, at(1)))!;
  const [asked] = await recordEvents(
    db,
    agent,
    id,
    [
      {
        clientId: "ask",
        kind: "request",
        title: "Post the launch note",
        data: { surface: "outreach" },
      },
    ],
    at(2),
  );
  const loopId = asked!.loopId!;
  const project = db.collection(RECORD_COLLECTIONS.projects).doc(id);
  await project
    .collection(RECORD_COLLECTIONS.loops)
    .doc(loopId)
    .update({
      review: {
        projectRevision: 3,
        briefVersion: 1,
        artifact: null,
        surface: "outreach",
      },
    });
  const resultToken = `${prefix}-result-token-0123456789abcdef`.slice(0, 32);
  await db
    .collection(RECORD_COLLECTIONS.shareLinks)
    .doc(resultToken)
    .set({
      projectId: id,
      ownerUid: owner.principalId,
      result: { eventId: asked!.id, digest: "a".repeat(64) },
      createdAt: at(3).toISOString(),
    });
  return { id, owner, contributor, agent, boardId, loopId, resultToken };
}

describe("the next release's records on real Firestore", () => {
  it("opens every member's portfolio and project, and the agent's", async () => {
    const { id, owner, contributor, agent } = await launched("rc-read");
    for (const grant of [
      owner,
      contributor,
      personGrant("rc-read-vic"),
      agent,
    ]) {
      expect(
        (await readPortfolio(db, grant, at(4))).map((row) => row.project.id),
      ).toEqual([id]);
      await expect(readBrief(db, grant, id, at(4))).resolves.toBeTruthy();
    }
    expect(
      (await readOwnedProjects(db, owner.principalId)).map((row) => row.id),
    ).toEqual([id]);
  });

  it("leaves the request to its owner and the result link closed", async () => {
    const { id, owner, contributor, loopId, resultToken } =
      await launched("rc-ask");
    await expect(
      actOnLoop(
        db,
        contributor,
        id,
        loopId,
        { action: "close", outcome: "dropped", evidence: [] },
        at(5),
      ),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      actOnLoop(
        db,
        owner,
        id,
        loopId,
        { action: "close", outcome: "done", evidence: [] },
        at(5),
      ),
    ).rejects.toMatchObject({ code: "conflict" });
    await expect(
      actOnLoop(
        db,
        owner,
        id,
        loopId,
        { action: "close", outcome: "dropped", evidence: [] },
        at(6),
      ),
    ).resolves.toMatchObject({ outcome: "dropped" });

    const linkRef = db
      .collection(RECORD_COLLECTIONS.shareLinks)
      .doc(resultToken);
    const stored = (await linkRef.get()).data();
    expect(await projectForShareLink(db, resultToken)).toBeNull();
    expect(
      await recordShareLinkOpen(db, resultToken, at(7), "rc-ask-sol"),
    ).toBe(false);
    await expect(
      askToJoin(db, "rc-ask-sol", resultToken, at(7)),
    ).rejects.toMatchObject({ code: "not-found" });
    expect(await shareLinkOf(db, owner, id)).toBeNull();
    const projectLink = await turnOnShareLink(db, owner, id, at(8));
    await turnOffShareLink(db, owner, id);
    expect(await projectForShareLink(db, projectLink)).toBeNull();
    expect((await linkRef.get()).data()).toEqual(stored);
  });

  it("keeps a revoked contributor off when another board is archived", async () => {
    const { id, owner, contributor } = await launched("rc-revoke");
    const { boardId } = await changeSharedBoard(
      db,
      owner.principalId,
      { action: "create", name: "Other", projectIds: [id] },
      at(9),
    );
    const { token } = await changeSharedBoard(
      db,
      owner.principalId,
      {
        action: "invite",
        boardId,
        role: "editor",
        grants: [{ projectId: id, role: "contributor" }],
      },
      at(9),
    );
    await changeSharedBoard(
      db,
      contributor.principalId,
      { action: "accept", token: token! },
      at(9),
    );
    await changeProjectMembers(
      db,
      owner,
      id,
      { remove: [contributor.principalId] },
      at(10),
    );
    await changeSharedBoard(
      db,
      owner.principalId,
      { action: "archive", boardId },
      at(11),
    );
    expect((await loadProject(db, id)).members).not.toHaveProperty(
      contributor.principalId,
    );
  });

  it("deletes accounts and projects with nothing left on boards or links", async () => {
    const { id, owner, contributor, boardId, resultToken } =
      await launched("rc-gone");
    await leaveProjectRecords(db, contributor.principalId, at(12));
    const boards = db.collection(RECORD_COLLECTIONS.boards);
    expect(
      (
        await boards
          .where("memberIds", "array-contains", contributor.principalId)
          .get()
      ).size,
    ).toBe(0);
    expect((await loadProject(db, id)).members).not.toHaveProperty(
      contributor.principalId,
    );
    await deleteProject(db, owner, id);
    expect(
      (await boards.where("pinnedIds", "array-contains", id).get()).size,
    ).toBe(0);
    expect((await boards.doc(boardId).get()).get("grantedIds")).toEqual([]);
    expect(
      (
        await db
          .collection(RECORD_COLLECTIONS.shareLinks)
          .doc(resultToken)
          .get()
      ).exists,
    ).toBe(false);
  });

  it("writes none of the next release's shapes from its own flows", async () => {
    const owner = personGrant("rc-own-ana");
    const { id } = await createProject(
      db,
      owner,
      { name: "Legacy", line: "", status: "active" },
      at(0),
    );
    await changeProjectMembers(
      db,
      owner,
      id,
      { add: { "rc-own-ola": "owner", "rc-own-vic": "viewer" } },
      at(1),
    );
    const minted = await mintAgentKey(
      db,
      owner.principalId,
      {
        label: "helper",
        scopes: ["read", "record", "loops"],
        projectIds: [id],
      },
      at(1),
    );
    const agent = (await verifyAgentKey(db, minted.token, at(1)))!;
    const [asked] = await recordEvents(
      db,
      agent,
      id,
      [
        {
          clientId: "ask",
          kind: "request",
          title: "Deploy the site",
          data: { surface: "site" },
        },
      ],
      at(2),
    );
    await actOnLoop(
      db,
      owner,
      id,
      asked!.loopId!,
      { action: "close", outcome: "done", evidence: [] },
      at(3),
    );
    const link = await turnOnShareLink(db, owner, id, at(4));
    await recordShareLinkOpen(db, link, at(5), "rc-own-sol");
    await leaveProjectRecords(db, "rc-own-ola", at(6));

    const project = db.collection(RECORD_COLLECTIONS.projects).doc(id);
    expect(Object.values((await loadProject(db, id)).members)).not.toContain(
      "contributor",
    );
    const loops = await project.collection(RECORD_COLLECTIONS.loops).get();
    expect(loops.docs.filter((doc) => doc.get("review") !== undefined)).toEqual(
      [],
    );
    const links = await db
      .collection(RECORD_COLLECTIONS.shareLinks)
      .where("projectId", "==", id)
      .get();
    expect(links.docs.map((doc) => Object.keys(doc.data()).sort())).toEqual([
      ["createdAt", "opens", "ownerUid", "projectId"],
    ]);
    expect(
      (
        await db
          .collection(RECORD_COLLECTIONS.boards)
          .where("memberIds", "array-contains", owner.principalId)
          .get()
      ).size,
    ).toBe(0);
    expect(
      (
        await project
          .collection(RECORD_COLLECTIONS.boardAccess)
          .doc("grants")
          .get()
      ).exists,
    ).toBe(false);
  });
});
