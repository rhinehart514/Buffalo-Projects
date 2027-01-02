import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  changeBrief,
  changeProjectMembers,
  createProject,
  mintAgentKey,
  personGrant,
  readBrief,
  recordEvents,
  updateProject,
  verifyAgentKey,
} from "@/projectRecord/store";

/** People and their agents on one project after 12/12: notes, evidence, no gate. */

let db: Firestore;
const jo = personGrant("c-jo");
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 7, 12, minutes));

beforeAll(() => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-coordination"),
  );
});
afterAll(async () => {
  await db.terminate();
});

async function sharedProject(name: string) {
  const project = await createProject(
    db,
    jo,
    { name, line: "", status: "active" },
    at(0),
  );
  return changeProjectMembers(
    db,
    jo,
    project.id,
    { add: { "c-nia": "owner" } },
    at(0),
  );
}

async function agentOf(holder: string, label: string) {
  const { token } = await mintAgentKey(
    db,
    holder,
    { label, scopes: ["read", "record", "loops"], projectIds: null },
    at(0),
  );
  const grant = await verifyAgentKey(db, token, at(0));
  if (!grant) {
    throw new Error("key did not verify");
  }
  return grant;
}

describe("people and agents after 12/12", () => {
  it("keeps an agent from changing status or the brief, and never refuses it for an older brief", async () => {
    const project = await sharedProject("Ceiling");
    const niaKoda = await agentOf("c-nia", "koda");
    const manager = {
      ...niaKoda,
      scopes: ["read", "record", "loops", "manage"] as const,
    };
    await expect(
      updateProject(
        db,
        { ...manager, scopes: [...manager.scopes] },
        project.id,
        { expectedRevision: project.revision, status: "paused" },
        at(1),
      ),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      changeBrief(
        db,
        { ...manager, scopes: [...manager.scopes] },
        project.id,
        { op: "write", section: "problem", text: "Mine", expectedVersion: 1 },
        at(1),
      ),
    ).rejects.toMatchObject({ code: "forbidden" });
    const written = await changeBrief(
      db,
      jo,
      project.id,
      {
        op: "write",
        section: "problem",
        text: "Pricing confuses people",
        expectedVersion: 1,
      },
      at(4),
    );
    expect(written.brief).toMatchObject({ version: 2, boundaries: {} });
    // An agent that read version 1 writes as before.
    const [noted] = await recordEvents(
      db,
      niaKoda,
      project.id,
      [{ clientId: "n", kind: "note", title: "Saw it" }],
      at(5),
    );
    expect(noted!.outcome).toBe("recorded");
    await expect(
      recordEvents(
        db,
        niaKoda,
        project.id,
        [{ clientId: "t", kind: "task", title: "Ship pricing" }],
        at(5),
      ),
    ).rejects.toMatchObject({ code: "invalid" });
    const read = await readBrief(db, jo, project.id, at(6));
    expect(read.project.brief.lines.map((line) => line.text)).toEqual([
      "Pricing confuses people",
    ]);
    // Nothing of the coordination layer is written.
    const base = db.collection("projectRecords").doc(project.id);
    for (const name of ["recordLoops", "recordBriefReads"]) {
      expect((await base.collection(name).get()).empty, name).toBe(true);
    }
    expect(
      (
        await db
          .collection("recordInbox")
          .where("projectId", "==", project.id)
          .get()
      ).empty,
    ).toBe(true);
  });
});
