import type { Firestore } from "firebase-admin/firestore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import { authorize, type ActorGrant } from "./core";
import { evidenceWriter } from "./evidenceStore";
import { askToJoin, joinStateByLink } from "./joins";
import { readOwnedProjects } from "./owned";
import {
  projectForShareLink,
  recordShareLinkOpen,
  shareLinkOf,
  turnOffShareLink,
  turnOnShareLink,
} from "./shareLinks";
import {
  forgetHandoffsOf,
  listProjectHandoffs,
  updateHandoff,
} from "./handoffStore";
import { changeSharedBoard } from "./sharedBoardsStore";
import { EVENT_KIND_RULES } from "@buffalo/schema";

import {
  attachSource,
  changeBrief,
  changeProjectMembers,
  createProject,
  deleteProject,
  leaveProjectRecords,
  listEvents,
  loadProject,
  mintAgentKey,
  personGrant,
  readBrief,
  readPortfolio,
  recordEvents,
  setPublished,
  updateProject,
  verifyAgentKey,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

// Two neighbors write shapes this release never writes. The next release
// stores a contributor on a project (granted through a shared board) and a
// link that opens one result. The release before 12/12 stored the
// coordination layer: open loops (an agent's request with a review snapshot
// among them), work handed to someone, each person's Next, the brief version
// each agent read, and keys with the loops scope. This release reads all of
// it without error, acts on none of it, gives a contributor ordinary work and
// nothing an owner holds, never opens a project from a result link, and
// keeps a revocation or a deletion true on every later release.

const T0 = new Date("2026-12-12T15:00:00.000Z");
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);

const ana = personGrant("ana");
const cam = personGrant("cam");
const vic = personGrant("vic");
const stranger = "sol";

const RESULT_TOKEN = "rEsuLt-link-token-0123456789abcd";
const LOOP_SNAPSHOT = {
  projectRevision: 3,
  briefVersion: 1,
  artifact: null,
  surface: "outreach",
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
});

/** A key as the release before 12/12 minted it, with the loops scope. */
async function agentOf(db: Firestore, holderId: string, projectId: string) {
  const { token } = await mintAgentKey(
    db,
    holderId,
    {
      label: "helper",
      scopes: ["read", "record", "loops"],
      projectIds: [projectId],
    },
    T0,
  );
  return (await verifyAgentKey(db, token, T0))!;
}

type Values = ReturnType<typeof createFirestoreFixture>["values"];

/** An agent's request as the release before 12/12 stored it: an event and its open loop. */
function storeRequest(
  values: Values,
  projectId: string,
  agent: ActorGrant,
  loopId: string,
  review: typeof LOOP_SNAPSHOT | null,
) {
  const base = `${RECORD_COLLECTIONS.projects}/${projectId}`;
  values.set(`${base}/${RECORD_COLLECTIONS.events}/${loopId}`, {
    id: loopId,
    projectId,
    kind: "request",
    title: `Post the launch note (${loopId})`,
    body: null,
    at: at(2).toISOString(),
    recordedAt: at(2).toISOString(),
    actor: agent.actor,
    holderId: agent.principalId,
    sourceId: null,
    url: null,
    data: { surface: "outreach" },
    contentHash: "0".repeat(64),
    supersedeKey: null,
    loopId,
    expiresAt: null,
    published: false,
  });
  values.set(`${base}/${RECORD_COLLECTIONS.loops}/${loopId}`, {
    id: loopId,
    projectId,
    kind: "request",
    needs: "person",
    title: `Post the launch note (${loopId})`,
    state: "open",
    openedBy: agent.actor,
    openedAt: at(2).toISOString(),
    openEventId: loopId,
    claim: null,
    outcome: null,
    closedBy: null,
    closedAt: null,
    evidence: [],
    revision: 1,
    assignee: { holderId: "cam", label: null },
  });
  if (review) {
    values.set(`${base}/${RECORD_COLLECTIONS.loops}/${loopId}`, {
      ...values.get(`${base}/${RECORD_COLLECTIONS.loops}/${loopId}`),
      review,
    });
  }
}

/** What the release before 12/12 left beside a project. */
function storeCoordination(values: Values, projectId: string) {
  const base = `${RECORD_COLLECTIONS.projects}/${projectId}`;
  values.set(`${RECORD_COLLECTIONS.inbox}/${projectId}_legacy`, {
    holderId: "cam",
    label: null,
    projectId,
    projectName: "Seeded",
    loopId: "legacy",
    kind: "request",
    title: "Post the launch note (legacy)",
    severity: null,
    state: "open",
    assignedAt: at(2).toISOString(),
  });
  values.set(`${base}/${RECORD_COLLECTIONS.events}/next1`, {
    id: "next1",
    projectId,
    kind: "next",
    title: "Ship the form",
    body: null,
    at: at(2).toISOString(),
    recordedAt: at(2).toISOString(),
    actor: { kind: "person", id: "ana" },
    holderId: "ana",
    sourceId: null,
    url: null,
    data: null,
    contentHash: "0".repeat(64),
    supersedeKey: "next||person:ana",
    loopId: null,
    expiresAt: null,
    published: false,
  });
  values.set(`${base}/${RECORD_COLLECTIONS.events}/loop1`, {
    id: "loop1",
    projectId,
    kind: "loop",
    title: "Claimed: Post the launch note (legacy)",
    body: null,
    at: at(2).toISOString(),
    recordedAt: at(2).toISOString(),
    actor: { kind: "person", id: "cam" },
    holderId: "cam",
    sourceId: null,
    url: null,
    data: null,
    contentHash: "0".repeat(64),
    supersedeKey: null,
    loopId: "legacy",
    expiresAt: null,
    published: false,
  });
  values.set(`${base}/${RECORD_COLLECTIONS.briefReads}/helper`, {
    holderId: "ana",
    label: "helper",
    version: 1,
    at: at(2).toISOString(),
  });
  values.set(`${RECORD_COLLECTIONS.signals}/handed1`, {
    id: "handed1",
    recipient: "p:cam",
    kind: "handed",
    projectId,
    projectName: "Seeded",
    loopId: "legacy",
    title: "Post the launch note (legacy)",
    by: { kind: "person", id: "ana" },
    at: at(2).toISOString(),
  });
}

/** A project as its neighbors leave it: every shape this release never writes, stored. */
async function launched() {
  const fixture = createFirestoreFixture();
  const { db, values } = fixture;
  const { id } = await createProject(
    db,
    ana,
    { name: "Seeded", line: "", status: "active" },
    T0,
  );
  await changeProjectMembers(db, ana, id, { add: { vic: "viewer" } }, at(1));
  // The board is how the next release grants a contributor.
  const { boardId } = await changeSharedBoard(
    db,
    "ana",
    { action: "create", name: "Team", projectIds: [id] },
    at(1),
  );
  const { token } = await changeSharedBoard(
    db,
    "ana",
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
    "cam",
    { action: "accept", token: token! },
    at(1),
  );
  const agent = await agentOf(db, "ana", id);
  storeRequest(values, id, agent, "reviewed", LOOP_SNAPSHOT);
  storeRequest(values, id, agent, "legacy", null);
  storeCoordination(values, id);
  values.set(`${RECORD_COLLECTIONS.shareLinks}/${RESULT_TOKEN}`, {
    projectId: id,
    ownerUid: "ana",
    result: { eventId: "reviewed", digest: "a".repeat(64) },
    createdAt: at(3).toISOString(),
  });
  return { ...fixture, id, boardId, agent };
}

/** Everything stored for the coordination layer, by path. */
function coordinationLeft(values: Values) {
  return [...values.keys()].filter(
    (path) =>
      path.includes(`/${RECORD_COLLECTIONS.loops}/`) ||
      path.includes(`/${RECORD_COLLECTIONS.briefReads}/`) ||
      path.startsWith(`${RECORD_COLLECTIONS.inbox}/`) ||
      path === `${RECORD_COLLECTIONS.signals}/handed1`,
  );
}

/** Roles as stored, whatever release wrote them. */
const memberRolesSchema = z.record(z.string(), z.string());

/** What only a neighbor writes, so a test can say this release wrote none of it. */
function launchOnlyWrites(values: Values) {
  const found: string[] = [];
  for (const [path, doc] of values) {
    if (
      path.startsWith(`${RECORD_COLLECTIONS.boards}/`) ||
      path.includes(`/${RECORD_COLLECTIONS.boardAccess}/`)
    ) {
      found.push(`${path}: board`);
    }
    const members = memberRolesSchema.safeParse(doc["members"]);
    if (
      path.split("/").length === 2 &&
      path.startsWith(`${RECORD_COLLECTIONS.projects}/`) &&
      members.success &&
      Object.values(members.data).includes("contributor")
    ) {
      found.push(`${path}: contributor`);
    }
    if (path.includes(`/${RECORD_COLLECTIONS.loops}/`)) {
      found.push(`${path}: loop`);
    }
    if (
      path.startsWith(`${RECORD_COLLECTIONS.inbox}/`) ||
      path.includes(`/${RECORD_COLLECTIONS.briefReads}/`)
    ) {
      found.push(`${path}: coordination`);
    }
    if (path.includes(`/${RECORD_COLLECTIONS.events}/`) && doc["loopId"]) {
      found.push(`${path}: loop event`);
    }
    if (
      path.startsWith(`${RECORD_COLLECTIONS.shareLinks}/`) &&
      "result" in doc
    ) {
      found.push(`${path}: result`);
    }
  }
  return found;
}

describe("records its neighbors write, read by this one", () => {
  it("opens every member's portfolio, project and owned list, and the agent's", async () => {
    const { db, id, agent } = await launched();
    expect((await loadProject(db, id)).members).toEqual({
      ana: "owner",
      vic: "viewer",
      cam: "contributor",
    });
    for (const grant of [ana, cam, vic, agent]) {
      expect(
        (await readPortfolio(db, grant, at(4))).map((row) => row.project.id),
      ).toEqual([id]);
      await expect(readBrief(db, grant, id, at(4))).resolves.toMatchObject({
        project: { id },
      });
    }
    expect((await readOwnedProjects(db, "ana")).map((row) => row.id)).toEqual([
      id,
    ]);
    expect(await readOwnedProjects(db, "cam")).toEqual([]);
  });

  it("gives a contributor ordinary work and nothing an owner holds", async () => {
    const { db, id } = await launched();
    const [note] = await recordEvents(
      db,
      cam,
      id,
      [{ clientId: "n1", kind: "note", title: "From a contributor" }],
      at(5),
    );
    expect(note!.outcome).toBe("recorded");
    await expect(
      recordEvents(
        db,
        cam,
        id,
        [{ clientId: "t1", kind: "task", title: "Fix the form" }],
        at(5),
      ),
    ).rejects.toMatchObject({ code: "invalid" });

    const { revision } = await loadProject(db, id);
    const owners = [
      [
        "rename",
        () =>
          updateProject(
            db,
            cam,
            id,
            { expectedRevision: revision, name: "Mine" },
            at(6),
          ),
      ],
      [
        "publish the project",
        () =>
          updateProject(
            db,
            cam,
            id,
            { expectedRevision: revision, visibility: "public" },
            at(6),
          ),
      ],
      [
        "publish an event",
        () => setPublished(db, cam, id, [note!.id], true, at(6)),
      ],
      [
        "change the brief",
        () =>
          changeBrief(
            db,
            cam,
            id,
            { op: "write", section: "price", text: "Free", expectedVersion: 1 },
            at(6),
          ),
      ],
      [
        "attach a source",
        () =>
          attachSource(
            db,
            cam,
            id,
            { kind: "site", ref: "example.com", countsPublicly: true },
            at(6),
          ),
      ],
      [
        "add a member",
        () =>
          changeProjectMembers(db, cam, id, { add: { sol: "owner" } }, at(6)),
      ],
      [
        "remove the owner",
        () => changeProjectMembers(db, cam, id, { remove: ["ana"] }, at(6)),
      ],
      ["share the project", () => turnOnShareLink(db, cam, id, at(6))],
      ["see the project link", () => shareLinkOf(db, cam, id)],
      ["take the link back", () => turnOffShareLink(db, cam, id)],
      ["delete the project", () => deleteProject(db, cam, id)],
    ] as const;
    for (const [what, act] of owners) {
      await expect(act(), what).rejects.toMatchObject({ code: "forbidden" });
    }
    // A uid that names something every object has is still nobody.
    const project = await loadProject(db, id);
    for (const uid of ["constructor", "toString", "__proto__"]) {
      expect(() => authorize(personGrant(uid), project, "manage"), uid).toThrow(
        expect.objectContaining({ code: "not-found" }),
      );
    }

    // The owner can always take a contributor off.
    await changeProjectMembers(db, ana, id, { remove: ["cam"] }, at(7));
    expect(await readPortfolio(db, cam, at(8))).toEqual([]);
  });

  it("reads stored loops, requests, Next and old keys without error, and acts on none of them", async () => {
    const { db, id, agent, values } = await launched();
    const before = coordinationLeft(values);
    expect(before).toHaveLength(5);
    for (const grant of [ana, cam, vic, agent]) {
      const brief = await readBrief(db, grant, id, at(9));
      expect(brief.state.attention.map((item) => item.why)).toEqual([]);
      expect(brief.recent.map((event) => event.kind)).toContain("request");
    }
    // The stored loops scope reads and records, and opens nothing.
    const [noted] = await recordEvents(
      db,
      agent,
      id,
      [{ clientId: "n1", kind: "note", title: "Posted it" }],
      at(10),
    );
    expect(noted!.outcome).toBe("recorded");
    for (const kind of ["request", "next", "task"] as const) {
      await expect(
        recordEvents(
          db,
          ana,
          id,
          [{ clientId: kind, kind, title: "x" }],
          at(10),
        ),
      ).rejects.toMatchObject({
        code: "invalid",
        message: EVENT_KIND_RULES[kind].retired,
      });
    }
    // Nothing this release did touched what was stored.
    expect(coordinationLeft(values)).toEqual(before);
    expect(
      values.get(
        `${RECORD_COLLECTIONS.projects}/${id}/${RECORD_COLLECTIONS.loops}/reviewed`,
      ),
    ).toMatchObject({ state: "open", review: LOOP_SNAPSHOT });
  });

  it("never opens, counts or joins the whole project from a result link", async () => {
    const { db, id, values } = await launched();
    const stored = values.get(
      `${RECORD_COLLECTIONS.shareLinks}/${RESULT_TOKEN}`,
    );
    expect(await projectForShareLink(db, RESULT_TOKEN)).toBeNull();
    expect(await recordShareLinkOpen(db, RESULT_TOKEN, at(12), stranger)).toBe(
      false,
    );
    expect(
      values.get(`${RECORD_COLLECTIONS.shareLinks}/${RESULT_TOKEN}`),
    ).toEqual(stored);
    await expect(
      askToJoin(db, stranger, RESULT_TOKEN, at(12)),
    ).rejects.toMatchObject({ code: "not-found" });
    await expect(
      joinStateByLink(db, stranger, RESULT_TOKEN),
    ).rejects.toMatchObject({ code: "not-found" });

    // The owner's link control sees only the whole-project link.
    expect(await shareLinkOf(db, ana, id)).toBeNull();
    const projectLink = await turnOnShareLink(db, ana, id, at(13));
    expect(projectLink).not.toBe(RESULT_TOKEN);
    expect(await shareLinkOf(db, ana, id)).toBe(projectLink);
    expect(await projectForShareLink(db, projectLink)).toEqual({
      projectId: id,
      ownerUid: "ana",
    });
    // Taking the project link back leaves the result link to its own control.
    await turnOffShareLink(db, ana, id);
    expect(await projectForShareLink(db, projectLink)).toBeNull();
    expect(
      values.get(`${RECORD_COLLECTIONS.shareLinks}/${RESULT_TOKEN}`),
    ).toEqual(stored);
  });

  it.each([
    ["a result of null", { result: null }],
    ["an empty result", { result: {} }],
    ["a result that is text", { result: "anything" }],
    [
      "a result without a project",
      { result: { eventId: "e", digest: "d" }, projectId: undefined },
    ],
  ])("opens nothing from a document holding %s", async (_, patch) => {
    const { db, id, values } = await launched();
    values.set(`${RECORD_COLLECTIONS.shareLinks}/${RESULT_TOKEN}`, {
      projectId: id,
      ownerUid: "ana",
      createdAt: at(3).toISOString(),
      ...patch,
    });
    expect(await projectForShareLink(db, RESULT_TOKEN)).toBeNull();
    expect(await recordShareLinkOpen(db, RESULT_TOKEN, at(12))).toBe(false);
    expect(await shareLinkOf(db, ana, id)).toBeNull();
  });

  it("opens nothing for a token that is unknown, malformed or withdrawn", async () => {
    const { db, values } = await launched();
    for (const token of [
      "unknown-token-0123456789abcdefgh",
      "short",
      "../recordShareLinks/x",
      `${RESULT_TOKEN}x`,
      "",
    ]) {
      expect(await projectForShareLink(db, token)).toBeNull();
      expect(await recordShareLinkOpen(db, token, at(12))).toBe(false);
    }
    values.delete(`${RECORD_COLLECTIONS.shareLinks}/${RESULT_TOKEN}`);
    expect(await projectForShareLink(db, RESULT_TOKEN)).toBeNull();
  });
});

describe("revocation and deletion hold on every later release", () => {
  it("drops a revoked contributor's board grant, so no board brings them back", async () => {
    const { db, id, values } = await launched();
    // A second board grants the same contributor the same project.
    const { boardId: second } = await changeSharedBoard(
      db,
      "ana",
      { action: "create", name: "Other", projectIds: [id] },
      at(14),
    );
    const { token } = await changeSharedBoard(
      db,
      "ana",
      {
        action: "invite",
        boardId: second,
        role: "editor",
        grants: [{ projectId: id, role: "contributor" }],
      },
      at(14),
    );
    await changeSharedBoard(
      db,
      "cam",
      { action: "accept", token: token! },
      at(14),
    );

    await changeProjectMembers(db, ana, id, { remove: ["cam"] }, at(15));
    const access = values.get(
      `${RECORD_COLLECTIONS.projects}/${id}/${RECORD_COLLECTIONS.boardAccess}/grants`,
    );
    expect(JSON.stringify(access)).not.toContain("cam");
    // Archiving the other board on the next release can't restore them.
    await changeSharedBoard(
      db,
      "ana",
      { action: "archive", boardId: second },
      at(16),
    );
    expect((await loadProject(db, id)).members).not.toHaveProperty("cam");
  });

  it("takes a deleted contributor off every board and project", async () => {
    const { db, id, values } = await launched();
    await leaveProjectRecords(db, "cam", at(17));
    expect((await loadProject(db, id)).members).toEqual({
      ana: "owner",
      vic: "viewer",
    });
    for (const [path, doc] of values) {
      if (
        path.startsWith(`${RECORD_COLLECTIONS.boards}/`) ||
        path.includes(RECORD_COLLECTIONS.boardAccess)
      ) {
        expect(JSON.stringify(doc), path).not.toContain("cam");
      }
    }
  });

  it("drops a grant left from a board they're no longer on, with the account", async () => {
    const { db, id, values } = await launched();
    const access = `${RECORD_COLLECTIONS.projects}/${id}/${RECORD_COLLECTIONS.boardAccess}/grants`;
    values.set(access, {
      rows: [
        ...(values.get(access)?.["rows"] ?? []),
        {
          uid: "vic",
          direct: "viewer",
          from: [{ boardId: "gone", role: "viewer" }],
        },
      ],
    });
    await leaveProjectRecords(db, "vic", at(17));
    expect(JSON.stringify(values.get(access))).not.toContain("vic");
  });

  it("archives a deleted owner's boards and withdraws what they granted", async () => {
    const { db, id, boardId, values } = await launched();
    // A second owner keeps the project after the first account goes.
    await changeProjectMembers(db, ana, id, { add: { ola: "owner" } }, at(18));
    await leaveProjectRecords(db, "ana", at(19));
    expect(values.has(`${RECORD_COLLECTIONS.boards}/${boardId}`)).toBe(false);
    expect((await loadProject(db, id)).members).toEqual({
      ola: "owner",
      vic: "viewer",
    });
  });

  it("takes a person's stored handed work when they're taken off a project", async () => {
    const { db, id, values } = await launched();
    await changeProjectMembers(db, ana, id, { remove: ["cam"] }, at(15));
    expect(values.has(`${RECORD_COLLECTIONS.inbox}/${id}_legacy`)).toBe(false);
  });

  it("deletes a project with its pins, its result link, its project link and everything stored before 12/12", async () => {
    const { db, id, boardId, values } = await launched();
    const projectLink = await turnOnShareLink(db, ana, id, at(20));
    await deleteProject(db, ana, id);
    expect(coordinationLeft(values)).toEqual([]);
    const board = values.get(`${RECORD_COLLECTIONS.boards}/${boardId}`);
    expect(JSON.stringify(board)).not.toContain(id);
    expect(values.has(`${RECORD_COLLECTIONS.shareLinks}/${RESULT_TOKEN}`)).toBe(
      false,
    );
    expect(values.has(`${RECORD_COLLECTIONS.shareLinks}/${projectLink}`)).toBe(
      false,
    );
  });

  it("deletes the last owner's account with a result link left on nothing", async () => {
    const { db, id, values } = await launched();
    await leaveProjectRecords(db, "cam", at(21));
    await leaveProjectRecords(db, "vic", at(21));
    await leaveProjectRecords(db, "ana", at(22));
    expect(values.has(`${RECORD_COLLECTIONS.projects}/${id}`)).toBe(false);
    expect(coordinationLeft(values)).toEqual([]);
    expect(values.has(`${RECORD_COLLECTIONS.shareLinks}/${RESULT_TOKEN}`)).toBe(
      false,
    );
    expect(launchOnlyWrites(values)).toEqual([]);
  });
});

describe("what this release writes", () => {
  it("never writes a contributor, a result link, a board or anything of the coordination layer", async () => {
    const { db, values } = createFirestoreFixture();
    const { id } = await createProject(
      db,
      ana,
      { name: "Legacy", line: "", status: "active" },
      T0,
    );
    await changeProjectMembers(
      db,
      ana,
      id,
      { add: { vic: "viewer", ola: "owner" } },
      at(1),
    );
    const agent = await agentOf(db, "ana", id);
    await recordEvents(
      db,
      agent,
      id,
      [{ clientId: "n", kind: "note", title: "Shipped it" }],
      at(2),
    );
    await recordEvents(
      db,
      ana,
      id,
      [{ clientId: "d", kind: "decision", title: "Drop the free tier" }],
      at(2),
    );
    await readBrief(db, agent, id, at(3));
    await changeBrief(
      db,
      ana,
      id,
      {
        op: "write",
        section: "problem",
        text: "Pills get missed",
        expectedVersion: 1,
      },
      at(3),
    );
    expect(
      values.get(`${RECORD_COLLECTIONS.projects}/${id}`)?.["brief"],
    ).toMatchObject({ version: 2, boundaries: {} });
    const link = await turnOnShareLink(db, ana, id, at(6));
    expect(await recordShareLinkOpen(db, link, at(7), stranger)).toBe(true);
    await turnOffShareLink(db, ana, id);
    await changeProjectMembers(db, ana, id, { remove: ["vic"] }, at(8));
    await leaveProjectRecords(db, "ola", at(9));
    expect(values.size).toBeGreaterThan(8);
    expect(launchOnlyWrites(values)).toEqual([]);
    await deleteProject(db, ana, id);
    expect(launchOnlyWrites(values)).toEqual([]);
  });
});

// The next release (12/17, the switchboard) writes a "done" line when a
// handoff closes, handoffs with doneWhen, closedBy and evidence, and
// handoffs to someone outside the project. This release reads all of it,
// keeps it on every write, shows no account or link hash, and lets nobody
// type a done line.
describe("the switchboard's records, read by this one", () => {
  const H = "h0123456789abcdef0123456789abcdef012345";
  const DONE = "d0123456789abcdef0123456789abcdef012345";
  const hash = "a".repeat(64);

  async function seeded() {
    const { db } = createFirestoreFixture();
    const project = await createProject(
      db,
      ana,
      { name: "Kiln", line: "", status: "active" },
      T0,
    );
    const iso = at(1).toISOString();
    const batch = db.batch();
    evidenceWriter(batch, db, project.id).set("events", DONE, {
      id: DONE,
      projectId: project.id,
      kind: "done",
      title: "Done: Fix the login bug",
      body: "Done by Riley (outside the team); marked done by them.",
      at: iso,
      recordedAt: iso,
      actor: { kind: "system", job: "outside" },
      holderId: null,
      sourceId: null,
      url: "https://riley.example/pr/9",
      data: { handoffId: H, closedBy: "person", outside: true },
      contentHash: hash,
      supersedeKey: null,
      loopId: null,
      expiresAt: null,
      published: false,
    });
    await batch.commit();
    await db
      .collection(RECORD_COLLECTIONS.handoffs)
      .doc(H)
      .set({
        id: H,
        projectId: project.id,
        ask: "Fix the login bug",
        detail: null,
        url: null,
        needsPerson: false,
        from: { kind: "person", id: "ana" },
        to: {
          kind: "outside",
          name: "@sam-k",
          handle: "sam-k",
          personId: "sam",
          linkHash: hash,
        },
        state: "working",
        history: [
          { state: "submitted", at: iso, by: ana.actor, message: null },
          {
            state: "working",
            at: iso,
            by: { kind: "system", job: "outside" },
            message: null,
          },
        ],
        artifacts: [],
        consent: null,
        doneWhen: { kind: "commit", sourceId: "src1", match: "login" },
        closedBy: null,
        evidence: null,
        createdAt: iso,
        updatedAt: iso,
        open: true,
        asker: "p:ana",
        assignee: `o:${hash.slice(0, 24)}`,
        holders: ["ana"],
        waitingOn: ["sam"],
        involved: ["ana", "sam"],
      });
    return { db, projectId: project.id };
  }

  it("reads a project with a done line, and the handoff without its account or link hash", async () => {
    const { db, projectId } = await seeded();
    const { events } = await listEvents(db, ana, projectId, { limit: 50 });
    expect(events.map((e) => e.kind)).toContain("done");
    await readBrief(db, ana, projectId, at(2));
    const listed = await listProjectHandoffs(db, ana, projectId, {
      openOnly: true,
    });
    expect(listed.handoffs.map((h) => h.id)).toEqual([H]);
    const text = JSON.stringify(listed);
    expect(text).not.toContain(hash);
    expect(text).not.toContain('"sam"');
  });

  it("keeps the new fields when it moves one, and never lets anyone type a done line", async () => {
    const { db, projectId } = await seeded();
    await updateHandoff(
      db,
      ana,
      projectId,
      H,
      { state: "canceled", message: "Not needed" },
      at(2),
    );
    const stored = (
      await db.collection(RECORD_COLLECTIONS.handoffs).doc(H).get()
    ).data();
    expect(stored).toMatchObject({
      state: "canceled",
      doneWhen: { kind: "commit", match: "login" },
      to: { kind: "outside", personId: "sam", linkHash: hash },
    });
    // Written only on next steps, so an older release reads the rest as before.
    expect(stored).not.toHaveProperty("checkIn");
    expect(EVENT_KIND_RULES.done.writers).toEqual([]);
    await expect(
      recordEvents(
        db,
        ana,
        projectId,
        [{ clientId: "d1", kind: "done", title: "Done: typed" }],
        at(3),
      ),
    ).rejects.toThrow();
  });

  it("forgets the account a handle named when it is deleted", async () => {
    const { db } = await seeded();
    await forgetHandoffsOf(db, "sam");
    const stored = (
      await db.collection(RECORD_COLLECTIONS.handoffs).doc(H).get()
    ).data();
    expect(JSON.stringify(stored)).not.toContain('"sam"');
  });

  it("lets who asked leave a project with a handoff outside it", async () => {
    const { db, projectId } = await seeded();
    await changeProjectMembers(
      db,
      ana,
      projectId,
      { add: { bo: "owner" } },
      at(2),
    );
    await expect(leaveProjectRecords(db, "ana", at(3))).resolves.toMatchObject({
      projectsLeft: 1,
      projectsDeleted: 0,
    });
    expect((await loadProject(db, projectId)).members).toEqual({ bo: "owner" });
  });
});
