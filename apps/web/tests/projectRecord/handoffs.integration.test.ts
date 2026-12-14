import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { handoffCreateSchema } from "@buffalo/schema";

import { RecordRuleBroken } from "@/projectRecord/core";
import {
  createHandoff,
  listProjectHandoffs,
  readWaiting,
  updateHandoff,
} from "@/projectRecord/handoffStore";
import {
  changeProjectMembers,
  createProject,
  leaveProjectRecords,
  mintAgentKey,
  personGrant,
  verifyAgentKey,
} from "@/projectRecord/store";

/** Handoffs on real Firestore: transactions that read queries, and every query they run. */

let db: Firestore;
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 14, 12, minutes));
const ana = personGrant("h-ana");
const bo = personGrant("h-bo");

beforeAll(() => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-handoffs"),
  );
});
afterAll(async () => {
  await db.terminate();
});

async function project(name: string, members: string[]) {
  const made = await createProject(
    db,
    ana,
    { name, line: "", status: "active" },
    at(0),
  );
  await changeProjectMembers(
    db,
    ana,
    made.id,
    { add: Object.fromEntries(members.map((uid) => [uid, "owner" as const])) },
    at(0),
  );
  return made.id;
}

describe("handoffs on Firestore", () => {
  it("hands off, waits, moves and finishes, with an agent that needs a person", async () => {
    const projectId = await project("Kiln", ["h-bo"]);
    const { key, token } = await mintAgentKey(
      db,
      "h-bo",
      { label: "koda", scopes: ["read", "record"], projectIds: null },
      at(0),
    );
    const koda = (await verifyAgentKey(db, token, at(0)))!;
    const made = await createHandoff(
      db,
      ana,
      projectId,
      handoffCreateSchema.parse({
        clientId: "launch",
        ask: "Send the launch email",
        to: { kind: "agent", keyId: key.id },
        needsPerson: true,
      }),
      at(1),
    );
    // Sent twice, one handoff.
    const again = await createHandoff(
      db,
      ana,
      projectId,
      handoffCreateSchema.parse({
        clientId: "launch",
        ask: "Send the launch email",
        to: { kind: "agent", keyId: key.id },
      }),
      at(2),
    );
    expect(again.id).toBe(made.id);
    expect((await readWaiting(db, koda)).waiting.map((h) => h.id)).toEqual([
      made.id,
    ]);
    await expect(
      updateHandoff(
        db,
        koda,
        projectId,
        made.id,
        { state: "completed" },
        at(3),
      ),
    ).rejects.toBeInstanceOf(RecordRuleBroken);
    await updateHandoff(
      db,
      koda,
      projectId,
      made.id,
      { state: "input-required", consent: { ask: "Send the draft" } },
      at(3),
    );
    const waiting = await readWaiting(db, bo);
    expect(waiting.waiting.map((h) => h.id)).toEqual([made.id]);
    expect(waiting.counts).toEqual({ [projectId]: 1 });
    expect(waiting.waiting[0]?.projectName).toBe("Kiln");
    expect((await readWaiting(db, koda)).total).toBe(0);
    const done = await updateHandoff(
      db,
      bo,
      projectId,
      made.id,
      { state: "completed", artifacts: [{ url: "https://example.com/sent" }] },
      at(4),
    );
    expect(done.history.map((move) => move.state)).toEqual([
      "submitted",
      "input-required",
      "completed",
    ]);
    expect((await readWaiting(db, bo)).total).toBe(0);
    expect(
      (await listProjectHandoffs(db, ana, projectId, { openOnly: true }))
        .handoffs,
    ).toEqual([]);
  });

  it("hands work on when someone leaves, and deletes an account's own", async () => {
    const projectId = await project("Loom", ["h-bo", "h-cy"]);
    const handed = await createHandoff(
      db,
      ana,
      projectId,
      handoffCreateSchema.parse({
        clientId: "a",
        ask: "Review the deck",
        to: { kind: "person", id: "h-bo" },
      }),
      at(1),
    );
    const asked = await createHandoff(
      db,
      bo,
      projectId,
      handoffCreateSchema.parse({
        clientId: "b",
        ask: "Fix the footer",
        to: { kind: "person", id: "h-cy" },
      }),
      at(1),
    );
    await leaveProjectRecords(db, "h-bo", at(2));
    const left = (
      await listProjectHandoffs(db, ana, projectId, { openOnly: false })
    ).handoffs;
    expect(left.map((h) => h.id)).toEqual([handed.id]);
    expect(left[0]).toMatchObject({
      to: { kind: "person", id: "h-cy" },
      state: "submitted",
    });
    expect(left.map((h) => h.id)).not.toContain(asked.id);
    expect(JSON.stringify(left)).not.toContain("h-bo");
    expect(
      (await readWaiting(db, personGrant("h-cy"))).waiting.map((h) => h.id),
    ).toEqual([handed.id]);
  });
});
