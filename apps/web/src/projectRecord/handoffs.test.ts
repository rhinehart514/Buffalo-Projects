import type { Firestore } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import {
  A2A_TASK_STATE,
  handoffCreateSchema,
  handoffSchema,
  handoffStateSchema,
  handoffUpdateSchema,
  HANDOFF_STATE_WORDS,
  type HandoffCreate,
} from "@buffalo/schema";

import { RecordRuleBroken, type ActorGrant } from "./core";
import {
  createHandoff,
  listProjectHandoffs,
  readWaiting,
  updateHandoff,
} from "./handoffStore";
import {
  changeProjectMembers,
  createProject,
  leaveProjectRecords,
  mintAgentKey,
  personGrant,
  revokeAgentKey,
  verifyAgentKey,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const T0 = new Date("2026-12-14T15:00:00.000Z");
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);

const ana = personGrant("ana");
const bo = personGrant("bo");
const cy = personGrant("cy");

async function rejected(work: Promise<unknown>, code: string) {
  await expect(work).rejects.toBeInstanceOf(RecordRuleBroken);
  await expect(work).rejects.toMatchObject({ code });
}

function ask(
  to: HandoffCreate["to"],
  extra: Partial<HandoffCreate> = {},
): HandoffCreate {
  return handoffCreateSchema.parse({
    clientId: "h1",
    ask: "Write the launch post",
    to,
    ...extra,
  });
}

async function setup(
  members: Record<string, "owner" | "viewer"> = { bo: "owner" },
) {
  const { db } = createFirestoreFixture();
  const project = await createProject(
    db,
    ana,
    { name: "Kiln", line: "", status: "active" },
    T0,
  );
  await changeProjectMembers(db, ana, project.id, { add: members }, T0);
  return { db, projectId: project.id };
}

async function agentOf(
  db: Firestore,
  holder: string,
  label = "koda",
  projectIds: string[] | null = null,
): Promise<{ grant: ActorGrant; keyId: string }> {
  const { key, token } = await mintAgentKey(
    db,
    holder,
    { label, scopes: ["read", "record"], projectIds },
    T0,
  );
  return { grant: (await verifyAgentKey(db, token, T0))!, keyId: key.id };
}

describe("handoff states", () => {
  it("name the A2A task states, with input-required shown as needs a person", () => {
    expect(handoffStateSchema.options).toEqual([
      "submitted",
      "working",
      "input-required",
      "completed",
      "failed",
      "canceled",
    ]);
    expect(HANDOFF_STATE_WORDS["input-required"]).toBe("Needs a person");
    expect(A2A_TASK_STATE["input-required"]).toBe("TASK_STATE_INPUT_REQUIRED");
    // Nothing moves a handoff back to where it started.
    expect(handoffUpdateSchema.safeParse({ state: "submitted" }).success).toBe(
      false,
    );
  });

  it("refuse links that are not http(s)", () => {
    expect(
      handoffCreateSchema.safeParse({
        clientId: "x",
        ask: "a",
        to: { kind: "person", id: "bo" },
        url: "javascript:alert(1)",
      }).success,
    ).toBe(false);
  });
});

describe("handing off work", () => {
  it("hands work to a person on the project, idempotent by clientId", async () => {
    const { db, projectId } = await setup();
    const first = await createHandoff(
      db,
      ana,
      projectId,
      ask(
        { kind: "person", id: "bo" },
        { detail: "  ", url: "https://x.dev/doc" },
      ),
      T0,
    );
    expect(first).toMatchObject({
      state: "submitted",
      stateWords: "Submitted",
      from: { kind: "person", id: "ana" },
      to: { kind: "person", id: "bo" },
      detail: null,
      url: "https://x.dev/doc",
      needsPerson: false,
    });
    expect(first).not.toHaveProperty("waitingOn");
    const again = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "person", id: "bo" }),
      at(1),
    );
    expect(again.id).toBe(first.id);
    expect(
      await listProjectHandoffs(db, ana, projectId, { openOnly: true }),
    ).toHaveLength(1);
  });

  it("refuses someone off the project, a viewer, or yourself", async () => {
    const { db, projectId } = await setup({ bo: "owner", vi: "viewer" });
    await rejected(
      createHandoff(db, ana, projectId, ask({ kind: "person", id: "zed" }), T0),
      "invalid",
    );
    await rejected(
      createHandoff(db, ana, projectId, ask({ kind: "person", id: "vi" }), T0),
      "invalid",
    );
    await rejected(
      createHandoff(db, ana, projectId, ask({ kind: "person", id: "ana" }), T0),
      "invalid",
    );
    // A viewer cannot hand off work either.
    await rejected(
      createHandoff(
        db,
        personGrant("vi"),
        projectId,
        ask({ kind: "person", id: "ana" }),
        T0,
      ),
      "forbidden",
    );
    // Someone off the project never learns it exists.
    await rejected(
      createHandoff(db, cy, projectId, ask({ kind: "person", id: "ana" }), T0),
      "not-found",
    );
  });

  it("hands work to an agent only when its key reaches the project", async () => {
    const { db, projectId } = await setup();
    const koda = await agentOf(db, "bo");
    const elsewhere = await agentOf(db, "bo", "narrow", ["other"]);
    const stranger = await agentOf(db, "cy", "stray");
    const made = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "agent", keyId: koda.keyId }),
      T0,
    );
    expect(made.to).toEqual({
      kind: "agent",
      keyId: koda.keyId,
      holderId: "bo",
      label: "koda",
    });
    for (const keyId of [elsewhere.keyId, stranger.keyId, "nokey123"]) {
      await rejected(
        createHandoff(
          db,
          ana,
          projectId,
          ask({ kind: "agent", keyId }, { clientId: keyId }),
          T0,
        ),
        "invalid",
      );
    }
  });

  it("attributes an agent's handoff to its key", async () => {
    const { db, projectId } = await setup();
    const koda = await agentOf(db, "ana");
    const made = await createHandoff(
      db,
      koda.grant,
      projectId,
      ask({ kind: "person", id: "bo" }),
      T0,
    );
    expect(made.from).toEqual({
      kind: "agent",
      keyId: koda.keyId,
      holderId: "ana",
      label: "koda",
    });
    expect(made.history[0]?.by).toMatchObject({
      kind: "agent",
      keyId: koda.keyId,
    });
  });
});

describe("moving a handoff", () => {
  it("lets only who asked or who it is handed to move it, and keeps its history", async () => {
    const { db, projectId } = await setup({ bo: "owner", cy: "owner" });
    const { id } = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "person", id: "bo" }),
      T0,
    );
    await rejected(
      updateHandoff(db, cy, projectId, id, { state: "working" }, at(1)),
      "forbidden",
    );
    await updateHandoff(db, bo, projectId, id, { state: "working" }, at(1));
    const done = await updateHandoff(
      db,
      bo,
      projectId,
      id,
      {
        state: "completed",
        message: "Posted the draft",
        artifacts: [{ url: "https://x.dev/post", name: "Draft" }],
      },
      at(2),
    );
    expect(done.state).toBe("completed");
    expect(done.history.map((m) => [m.state, m.at])).toEqual([
      ["submitted", T0.toISOString()],
      ["working", at(1).toISOString()],
      ["completed", at(2).toISOString()],
    ]);
    expect(done.history[2]).toMatchObject({
      by: { kind: "person", id: "bo" },
      message: "Posted the draft",
    });
    expect(done.artifacts).toEqual([
      { url: "https://x.dev/post", name: "Draft" },
    ]);
    // Finished stays finished.
    await rejected(
      updateHandoff(db, bo, projectId, id, { state: "working" }, at(3)),
      "conflict",
    );
  });

  it("lets only who asked cancel, and only the assignee fail it", async () => {
    const { db, projectId } = await setup();
    const { id } = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "person", id: "bo" }),
      T0,
    );
    await rejected(
      updateHandoff(db, bo, projectId, id, { state: "canceled" }, at(1)),
      "forbidden",
    );
    await rejected(
      updateHandoff(db, ana, projectId, id, { state: "failed" }, at(1)),
      "forbidden",
    );
    const canceled = await updateHandoff(
      db,
      ana,
      projectId,
      id,
      { state: "canceled", message: "Not needed" },
      at(1),
    );
    expect(canceled.stateWords).toBe("Canceled");
  });

  it("never lets an agent mark done what needs a person's consent", async () => {
    const { db, projectId } = await setup();
    const koda = await agentOf(db, "bo");
    const { id } = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "agent", keyId: koda.keyId }, { needsPerson: true }),
      T0,
    );
    await updateHandoff(
      db,
      koda.grant,
      projectId,
      id,
      { state: "working" },
      at(1),
    );
    await rejected(
      updateHandoff(
        db,
        koda.grant,
        projectId,
        id,
        { state: "completed" },
        at(2),
      ),
      "forbidden",
    );
    const needs = await updateHandoff(
      db,
      koda.grant,
      projectId,
      id,
      {
        state: "input-required",
        message: "Draft ready to send",
        artifacts: [{ url: "https://x.dev/draft" }],
      },
      at(2),
    );
    expect(needs.stateWords).toBe("Needs a person");
    // The person behind the agent, and who asked, both see it waiting.
    expect((await readWaiting(db, bo)).waiting.map((h) => h.id)).toEqual([id]);
    expect((await readWaiting(db, ana)).waiting.map((h) => h.id)).toEqual([id]);
    // A person finishes it.
    const done = await updateHandoff(
      db,
      bo,
      projectId,
      id,
      { state: "completed" },
      at(3),
    );
    expect(done.state).toBe("completed");
    expect((await readWaiting(db, bo)).total).toBe(0);
  });

  it("lets an agent finish ordinary work handed to it", async () => {
    const { db, projectId } = await setup();
    const koda = await agentOf(db, "ana");
    const { id } = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "agent", keyId: koda.keyId }),
      T0,
    );
    expect(
      (await readWaiting(db, koda.grant)).waiting.map((h) => h.id),
    ).toEqual([id]);
    const done = await updateHandoff(
      db,
      koda.grant,
      projectId,
      id,
      { state: "completed" },
      at(1),
    );
    expect(done.history.at(-1)?.by).toMatchObject({ keyId: koda.keyId });
  });
});

describe("waiting on you", () => {
  it("lists open work handed to you, oldest first, with counts per project", async () => {
    const { db, projectId } = await setup();
    const other = await createProject(
      db,
      ana,
      { name: "Loom", line: "", status: "active" },
      T0,
    );
    await changeProjectMembers(db, ana, other.id, { add: { bo: "owner" } }, T0);
    const second = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "person", id: "bo" }, { clientId: "b" }),
      at(2),
    );
    const first = await createHandoff(
      db,
      ana,
      other.id,
      ask({ kind: "person", id: "bo" }, { clientId: "a" }),
      at(1),
    );
    const third = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "person", id: "bo" }, { clientId: "c" }),
      at(3),
    );
    const waiting = await readWaiting(db, bo);
    expect(waiting.waiting.map((h) => h.id)).toEqual([
      first.id,
      second.id,
      third.id,
    ]);
    expect(waiting.waiting[0]?.projectName).toBe("Loom");
    expect(waiting.counts).toEqual({ [projectId]: 2, [other.id]: 1 });
    expect(waiting.total).toBe(3);
    // Who asked sees what they are waiting for, not what waits on them.
    const asker = await readWaiting(db, ana);
    expect(asker.total).toBe(0);
    expect(asker.asked).toHaveLength(3);
    // Answering a needs-a-person moves it back to the assignee.
    await updateHandoff(
      db,
      bo,
      projectId,
      second.id,
      { state: "input-required", message: "Which channel?" },
      at(4),
    );
    expect((await readWaiting(db, ana)).waiting.map((h) => h.id)).toEqual([
      second.id,
    ]);
    expect((await readWaiting(db, bo)).total).toBe(2);
    await updateHandoff(
      db,
      ana,
      projectId,
      second.id,
      { state: "working", message: "LinkedIn" },
      at(5),
    );
    expect((await readWaiting(db, ana)).total).toBe(0);
    expect((await readWaiting(db, bo)).total).toBe(3);
  });
});

describe("losing access", () => {
  it("hands open work to an owner when its assignee leaves, and cancels what they asked", async () => {
    const { db, projectId } = await setup({ bo: "owner", cy: "owner" });
    const handed = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "person", id: "bo" }),
      T0,
    );
    const asked = await createHandoff(
      db,
      bo,
      projectId,
      ask({ kind: "person", id: "cy" }, { clientId: "h2" }),
      T0,
    );
    await changeProjectMembers(db, ana, projectId, { remove: ["bo"] }, at(1));
    const list = await listProjectHandoffs(db, ana, projectId, {
      openOnly: false,
    });
    const after = new Map(list.map((h) => [h.id, h]));
    expect(after.get(handed.id)).toMatchObject({
      state: "submitted",
      to: { kind: "person", id: "cy" },
    });
    expect(after.get(handed.id)?.history.at(-1)?.by).toEqual({
      kind: "system",
      job: "access-change",
    });
    expect(after.get(asked.id)?.state).toBe("canceled");
    expect((await readWaiting(db, cy)).waiting.map((h) => h.id)).toEqual([
      handed.id,
    ]);
  });

  it("gives a revoked key's work to the person who held it", async () => {
    const { db, projectId } = await setup();
    const koda = await agentOf(db, "bo");
    const { id } = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "agent", keyId: koda.keyId }),
      T0,
    );
    await revokeAgentKey(db, "bo", koda.keyId, at(1));
    const [moved] = await listProjectHandoffs(db, ana, projectId, {
      openOnly: true,
    });
    expect(moved).toMatchObject({ id, to: { kind: "person", id: "bo" } });
    expect((await readWaiting(db, bo)).total).toBe(1);
  });

  it("deletes an account's handoffs and keeps its moves on others' without it", async () => {
    const { db, projectId } = await setup({ bo: "owner", cy: "owner" });
    const theirs = await createHandoff(
      db,
      bo,
      projectId,
      ask({ kind: "person", id: "ana" }),
      T0,
    );
    const others = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "person", id: "cy" }, { clientId: "h2" }),
      T0,
    );
    await leaveProjectRecords(db, "bo", at(1));
    const list = await listProjectHandoffs(db, ana, projectId, {
      openOnly: false,
    });
    expect(list.map((h) => h.id)).toEqual([others.id]);
    expect(list.map((h) => h.id)).not.toContain(theirs.id);
    expect(JSON.stringify(list)).not.toContain('"bo"');
  });

  it("scrubs a deleted account from history on handoffs it only moved", async () => {
    const { db, values } = createFirestoreFixture();
    const project = await createProject(
      db,
      ana,
      { name: "Kiln", line: "", status: "active" },
      T0,
    );
    await changeProjectMembers(
      db,
      ana,
      project.id,
      { add: { bo: "owner", cy: "owner" } },
      T0,
    );
    const { id } = await createHandoff(
      db,
      ana,
      project.id,
      ask({ kind: "person", id: "bo" }),
      T0,
    );
    await updateHandoff(
      db,
      bo,
      project.id,
      id,
      { state: "working", message: "On it, bo here" },
      at(1),
    );
    await leaveProjectRecords(db, "bo", at(2));
    const stored = handoffSchema.parse(values.get(`recordHandoffs/${id}`));
    expect(stored.to).toEqual({ kind: "person", id: "cy" });
    expect(stored.involved).not.toContain("bo");
    expect(JSON.stringify(stored)).not.toContain("bo here");
    expect(JSON.stringify(stored)).not.toContain('"bo"');
  });

  it("deletes handoffs with their project", async () => {
    const { db, values } = createFirestoreFixture();
    const project = await createProject(
      db,
      ana,
      { name: "Solo", line: "", status: "active" },
      T0,
    );
    const koda = await agentOf(db, "ana");
    await createHandoff(
      db,
      ana,
      project.id,
      ask({ kind: "agent", keyId: koda.keyId }),
      T0,
    );
    await leaveProjectRecords(db, "ana", at(1));
    expect(
      [...values.keys()].filter((path) => path.startsWith("recordHandoffs/")),
    ).toEqual([]);
  });
});
