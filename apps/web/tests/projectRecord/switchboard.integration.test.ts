import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { handoffCreateSchema, recordEventSchema } from "@buffalo/schema";

import {
  countWaiting,
  createHandoff,
  moveByLink,
  readByLink,
  readDelivered,
  readHandoff,
  readWaiting,
} from "@/projectRecord/handoffStore";
import {
  attachSource,
  changeProjectMembers,
  createProject,
  personGrant,
  recordEvents,
  sourceAdapterGrant,
} from "@/projectRecord/store";

/**
 * The switchboard on real Firestore (12/17): evidence closes a handoff inside
 * the source's own write transaction, a private link is found by its hash,
 * and the in-band count is one aggregate query.
 */

let db: Firestore;
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 17, 12, minutes));
const ana = personGrant("sw-ana");

beforeAll(() => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-switchboard"),
  );
});
afterAll(async () => {
  await db.terminate();
});

describe("the switchboard on Firestore", () => {
  it("closes on a source's commit, writes both lines, and serves a link handoff", async () => {
    const project = await createProject(
      db,
      ana,
      { name: "Switch", line: "", status: "active" },
      at(0),
    );
    await changeProjectMembers(
      db,
      ana,
      project.id,
      { add: { "sw-bo": "owner" } },
      at(0),
    );
    const repo = await attachSource(
      db,
      ana,
      project.id,
      { kind: "repo", ref: "switch/app", countsPublicly: false },
      at(0),
    );
    const made = await createHandoff(
      db,
      ana,
      project.id,
      handoffCreateSchema.parse({
        clientId: "fix",
        ask: "Fix the login bug",
        to: { kind: "person", id: "sw-bo" },
        doneWhen: { kind: "commit", sourceId: repo.id, match: "login" },
      }),
      at(1),
    );
    expect(await countWaiting(db, personGrant("sw-bo"), at(1))).toBe(1);
    await recordEvents(
      db,
      sourceAdapterGrant("sw-ana", project.id, repo.id, "github"),
      project.id,
      [
        {
          clientId: "commit:abc",
          kind: "commit",
          title: "Fix login redirect",
          at: at(2).toISOString(),
          sourceId: repo.id,
        },
      ],
      at(3),
    );
    const closed = await readHandoff(db, ana, made.id, at(4));
    expect(closed).toMatchObject({ state: "completed", closedBy: "evidence" });
    const events = await db
      .collection("projectRecords")
      .doc(project.id)
      .collection("recordEvents")
      .where("kind", "==", "done")
      .get();
    expect(
      events.docs.map((d) => recordEventSchema.parse(d.data()).title),
    ).toEqual(["Fix the login bug".replace(/^/u, "Done: ")]);
    expect((await readDelivered(db, "sw-bo")).map((l) => l.handoffId)).toEqual([
      made.id,
    ]);

    const outside = await createHandoff(
      db,
      ana,
      project.id,
      handoffCreateSchema.parse({
        clientId: "outside",
        ask: "Review the pricing page",
        to: { kind: "link", name: "Riley" },
      }),
      at(5),
    );
    const token = outside.outsideLink!.split("/o/")[1]!;
    expect((await readByLink(db, token))?.ask).toBe("Review the pricing page");
    await moveByLink(
      db,
      token,
      {
        state: "completed",
        artifacts: [{ url: "https://riley.example/notes" }],
      },
      at(6),
    );
    expect((await readByLink(db, token))?.state).toBe("completed");
    expect((await readWaiting(db, ana, { now: at(7) })).asked).toEqual([]);
  });
});
