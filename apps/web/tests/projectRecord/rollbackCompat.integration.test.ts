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
  changeProjectMembers,
  createProject,
  deleteProject,
  leaveProjectRecords,
  loadProject,
  mintAgentKey,
  personGrant,
  readBrief,
  readChanges,
  readPortfolio,
  recordEvents,
  verifyAgentKey,
} from "@/projectRecord/store";

/**
 * The records its neighbors store (from the next release, a contributor
 * granted through a board and a one-result link; from before 12/12, an open
 * request with its review snapshot, handed work, the brief versions agents
 * read, keys with the loops scope), read and cleaned up by this release on
 * real Firestore: its queries, transactions and recursive deletes, which the
 * unit fixture only imitates (rollbackCompat.test.ts).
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
  // What the release before 12/12 stored for an agent's request.
  const loopId = `${prefix}-ask`;
  const project = db.collection(RECORD_COLLECTIONS.projects).doc(id);
  await project
    .collection(RECORD_COLLECTIONS.events)
    .doc(loopId)
    .set({
      id: loopId,
      projectId: id,
      kind: "request",
      title: "Post the launch note",
      body: null,
      at: at(2).toISOString(),
      recordedAt: at(2).toISOString(),
      actor: agent.actor,
      holderId: owner.principalId,
      sourceId: null,
      url: null,
      data: { surface: "outreach" },
      contentHash: "0".repeat(64),
      supersedeKey: null,
      loopId,
      expiresAt: null,
      published: false,
    });
  await project
    .collection(RECORD_COLLECTIONS.loops)
    .doc(loopId)
    .set({
      id: loopId,
      projectId: id,
      kind: "request",
      needs: "person",
      title: "Post the launch note",
      state: "open",
      openedBy: agent.actor,
      openedAt: at(2).toISOString(),
      openEventId: loopId,
      review: {
        projectRevision: 3,
        briefVersion: 1,
        artifact: null,
        surface: "outreach",
      },
      claim: null,
      outcome: null,
      closedBy: null,
      closedAt: null,
      evidence: [],
      revision: 1,
      assignee: { holderId: contributor.principalId, label: null },
    });
  await db
    .collection(RECORD_COLLECTIONS.inbox)
    .doc(`${id}_${loopId}`)
    .set({
      holderId: contributor.principalId,
      label: null,
      projectId: id,
      projectName: "Seeded",
      loopId,
      kind: "request",
      title: "Post the launch note",
      severity: null,
      state: "open",
      assignedAt: at(2).toISOString(),
    });
  await project
    .collection(RECORD_COLLECTIONS.briefReads)
    .doc(agent.actor.kind === "agent" ? agent.actor.keyId : "agent")
    .set({
      holderId: owner.principalId,
      label: "helper",
      version: 1,
      at: at(2).toISOString(),
    });
  const resultToken = `${prefix}-result-token-0123456789abcdef`.slice(0, 32);
  await db
    .collection(RECORD_COLLECTIONS.shareLinks)
    .doc(resultToken)
    .set({
      projectId: id,
      ownerUid: owner.principalId,
      result: { eventId: loopId, digest: "a".repeat(64) },
      createdAt: at(3).toISOString(),
    });
  return { id, owner, contributor, agent, boardId, loopId, resultToken };
}

/** What is still stored of the coordination layer for one project. */
async function coordinationLeft(id: string) {
  const project = db.collection(RECORD_COLLECTIONS.projects).doc(id);
  const [loops, reads, inbox] = await Promise.all([
    project.collection(RECORD_COLLECTIONS.loops).get(),
    project.collection(RECORD_COLLECTIONS.briefReads).get(),
    db.collection(RECORD_COLLECTIONS.inbox).where("projectId", "==", id).get(),
  ]);
  return loops.size + reads.size + inbox.size;
}

describe("its neighbors' records on real Firestore", () => {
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

  it("reads the stored request and Next without acting on them, and keeps the result link closed", async () => {
    const { id, owner, agent, loopId, resultToken } = await launched("rc-ask");
    expect(await coordinationLeft(id)).toBe(3);
    const brief = await readBrief(db, owner, id, at(5));
    expect(brief.recent.map((event) => event.id)).toContain(loopId);
    expect(brief.state.attention).toEqual([]);
    const { changes } = await readChanges(db, agent, id, {
      since: `${at(0).toISOString()}~0`,
      limit: 100,
      now: at(30),
    });
    expect(changes.map((change) => change.kind)).not.toContain("request");
    expect(changes.length).toBeGreaterThan(0);
    // The stored loops scope still records; nothing it writes opens anything.
    const [noted] = await recordEvents(
      db,
      agent,
      id,
      [{ clientId: "posted", kind: "note", title: "Posted the launch note" }],
      at(6),
    );
    expect(noted!.outcome).toBe("recorded");
    expect(
      (
        await db
          .collection(RECORD_COLLECTIONS.projects)
          .doc(id)
          .collection(RECORD_COLLECTIONS.loops)
          .doc(loopId)
          .get()
      ).data(),
    ).toMatchObject({ state: "open", revision: 1 });
    expect(await coordinationLeft(id)).toBe(3);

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

  it("deletes accounts and projects with nothing left on boards, links or the coordination layer", async () => {
    const { id, owner, contributor, boardId, resultToken } =
      await launched("rc-gone");
    await leaveProjectRecords(db, contributor.principalId, at(12));
    // Work handed to the account goes with it.
    expect(
      (
        await db
          .collection(RECORD_COLLECTIONS.inbox)
          .where("holderId", "==", contributor.principalId)
          .get()
      ).size,
    ).toBe(0);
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
    expect(await coordinationLeft(id)).toBe(0);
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

  it("writes none of its neighbors' shapes from its own flows", async () => {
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
    await recordEvents(
      db,
      agent,
      id,
      [
        { clientId: "deploy", kind: "deploy", title: "Deployed the site" },
        { clientId: "decide", kind: "note", title: "Drop the free tier" },
      ],
      at(2),
    );
    await readBrief(db, agent, id, at(3));
    const link = await turnOnShareLink(db, owner, id, at(4));
    await recordShareLinkOpen(db, link, at(5), "rc-own-sol");
    await leaveProjectRecords(db, "rc-own-ola", at(6));

    const project = db.collection(RECORD_COLLECTIONS.projects).doc(id);
    expect(Object.values((await loadProject(db, id)).members)).not.toContain(
      "contributor",
    );
    expect(await coordinationLeft(id)).toBe(0);
    const events = await project.collection(RECORD_COLLECTIONS.events).get();
    expect(events.docs.filter((doc) => doc.get("loopId") !== null)).toEqual([]);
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
