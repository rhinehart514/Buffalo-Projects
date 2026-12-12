import type { Firestore } from "firebase-admin/firestore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import { authorize, type ActorGrant } from "./core";
import { askToJoin, joinStateByLink } from "./joins";
import { readOwnedProjects } from "./owned";
import {
  projectForShareLink,
  recordShareLinkOpen,
  shareLinkOf,
  turnOffShareLink,
  turnOnShareLink,
} from "./shareLinks";
import { changeSharedBoard } from "./sharedBoardsStore";
import {
  actOnLoop,
  attachSource,
  changeBrief,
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
  setPublished,
  updateProject,
  verifyAgentKey,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

// The next release stores three shapes this one never writes: a contributor
// on a project (granted through a shared board), an agent's request carrying
// a review snapshot, and a link that opens one result. This release must
// read all of them, give a contributor ordinary work and nothing an owner
// holds, leave agents' requests to owners, never open a project from a
// result link, and keep a revocation or a deletion true on every later
// release. It never writes any of the three itself.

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

async function ask(db: Firestore, agent: ActorGrant, id: string, key: string) {
  const [asked] = await recordEvents(
    db,
    agent,
    id,
    [
      {
        clientId: key,
        kind: "request",
        title: `Post the launch note (${key})`,
        data: { surface: "outreach" },
      },
    ],
    at(2),
  );
  return asked!.loopId!;
}

/** A project as the next release leaves it: every new shape stored. */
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
  const reviewed = await ask(db, agent, id, "reviewed");
  const legacy = await ask(db, agent, id, "legacy");
  const loopPath = `${RECORD_COLLECTIONS.projects}/${id}/${RECORD_COLLECTIONS.loops}/${reviewed}`;
  values.set(loopPath, { ...values.get(loopPath), review: LOOP_SNAPSHOT });
  values.set(`${RECORD_COLLECTIONS.shareLinks}/${RESULT_TOKEN}`, {
    projectId: id,
    ownerUid: "ana",
    result: { eventId: reviewed, digest: "a".repeat(64) },
    createdAt: at(3).toISOString(),
  });
  return { ...fixture, id, boardId, agent, reviewed, legacy };
}

/** Roles as stored, whatever release wrote them. */
const memberRolesSchema = z.record(z.string(), z.string());

/** What only the next release writes, so a test can say none of it was. */
function launchOnlyWrites(
  values: ReturnType<typeof createFirestoreFixture>["values"],
) {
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
    if (path.includes(`/${RECORD_COLLECTIONS.loops}/`) && "review" in doc) {
      found.push(`${path}: review`);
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

describe("records the next release writes, read by this one", () => {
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
      await expect(readBrief(db, grant, id, at(4))).resolves.toBeTruthy();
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
    const [task] = await recordEvents(
      db,
      cam,
      id,
      [{ clientId: "t1", kind: "task", title: "Fix the form" }],
      at(5),
    );
    await expect(
      actOnLoop(
        db,
        cam,
        id,
        task!.loopId!,
        { action: "claim", minutes: 30 },
        at(5),
      ),
    ).resolves.toMatchObject({ state: "claimed" });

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
            { op: "boundary", surface: "money", setting: "free" },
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

  it("leaves an agent's request to an owner, and won't approve one it can't check", async () => {
    const { db, id, agent, reviewed, legacy } = await launched();
    const close = (outcome: "done" | "dropped") =>
      ({ action: "close", outcome, evidence: [] }) as const;
    for (const grant of [cam, vic, agent]) {
      for (const action of [
        close("done"),
        close("dropped"),
        { action: "claim", minutes: 30 } as const,
        { action: "assign", to: { holderId: "cam", label: null } } as const,
      ]) {
        await expect(
          actOnLoop(db, grant, id, reviewed, action, at(9)),
        ).rejects.toMatchObject({ code: "forbidden" });
      }
      await expect(
        recordEvents(
          db,
          grant,
          id,
          [
            {
              clientId: "r1",
              kind: "decision",
              title: "Yes",
              resolves: legacy,
            },
          ],
          at(9),
        ),
      ).rejects.toMatchObject({ code: "forbidden" });
    }
    // A snapshot this release can't check is never approved here.
    await expect(
      actOnLoop(db, ana, id, reviewed, close("done"), at(10)),
    ).rejects.toMatchObject({ code: "conflict" });
    await expect(
      recordEvents(
        db,
        ana,
        id,
        [
          {
            clientId: "r2",
            kind: "decision",
            title: "Yes",
            resolves: reviewed,
          },
        ],
        at(10),
      ),
    ).rejects.toMatchObject({ code: "conflict" });
    // The owner can always decline it, and answers older asks as before.
    await expect(
      actOnLoop(db, ana, id, reviewed, close("dropped"), at(11)),
    ).resolves.toMatchObject({ state: "closed", outcome: "dropped" });
    await expect(
      actOnLoop(db, ana, id, legacy, close("done"), at(11)),
    ).resolves.toMatchObject({ state: "closed", outcome: "done" });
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

  it("deletes a project with its pins, its result link and its project link", async () => {
    const { db, id, boardId, values } = await launched();
    const projectLink = await turnOnShareLink(db, ana, id, at(20));
    await deleteProject(db, ana, id);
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
    expect(values.has(`${RECORD_COLLECTIONS.shareLinks}/${RESULT_TOKEN}`)).toBe(
      false,
    );
    expect(launchOnlyWrites(values)).toEqual([]);
  });
});

describe("what this release writes", () => {
  it("never writes a contributor, a review snapshot, a result link or a board", async () => {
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
    const asked = await ask(db, agent, id, "legacy");
    await actOnLoop(
      db,
      ana,
      id,
      asked,
      { action: "close", outcome: "done", evidence: [] },
      at(3),
    );
    const [task] = await recordEvents(
      db,
      ana,
      id,
      [
        {
          clientId: "t",
          kind: "task",
          title: "Ship it",
          data: { assignee: { holderId: "ola", label: null } },
        },
      ],
      at(4),
    );
    await actOnLoop(
      db,
      personGrant("ola"),
      id,
      task!.loopId!,
      { action: "close", outcome: "done", evidence: [] },
      at(5),
    );
    const link = await turnOnShareLink(db, ana, id, at(6));
    expect(await recordShareLinkOpen(db, link, at(7), stranger)).toBe(true);
    await turnOffShareLink(db, ana, id);
    await changeProjectMembers(db, ana, id, { remove: ["vic"] }, at(8));
    await leaveProjectRecords(db, "ola", at(9));
    expect(values.size).toBeGreaterThan(10);
    expect(launchOnlyWrites(values)).toEqual([]);
    await deleteProject(db, ana, id);
    expect(launchOnlyWrites(values)).toEqual([]);
  });
});
