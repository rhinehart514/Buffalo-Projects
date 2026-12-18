// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  noteForShareLink,
  projectForShareLink,
  sharedNotesOf,
  shareNote,
  shareLinkOf,
  turnOffSharedNote,
} from "./shareLinks";
import { RECORD_COLLECTIONS } from "./collectionsStore";
import {
  createProject,
  deleteProject,
  mintAgentKey,
  personGrant,
  verifyAgentKey,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date("2026-12-18T15:00:00Z");

async function setup() {
  const { db } = createFirestoreFixture();
  const ana = personGrant("ana");
  const project = await createProject(
    db,
    ana,
    { name: "Glaze", line: "Kiln scheduling", status: "active" },
    NOW,
  );
  const { token } = await mintAgentKey(
    db,
    "ana",
    { label: "Claude", scopes: ["read", "record"], projectIds: null },
    NOW,
  );
  const agent = (await verifyAgentKey(db, token, NOW))!;
  return { db, ana, agent, projectId: project.id };
}

describe("a note shared by link, without the project (12/18)", () => {
  it("opens the note and the project's name, never the project", async () => {
    const { db, ana, agent, projectId } = await setup();
    const note = await shareNote(
      db,
      agent,
      projectId,
      {
        text: "Shipped the booking page.\nNext: payments.",
        links: [{ url: "https://glaze.example/book", name: "Booking" }],
      },
      NOW,
    );
    expect(note.by).toEqual({ kind: "agent", label: "Claude" });

    expect(await noteForShareLink(db, note.token)).toEqual({
      projectName: "Glaze",
      text: "Shipped the booking page.\nNext: payments.",
      links: [{ url: "https://glaze.example/book", name: "Booking" }],
      by: { kind: "agent", label: "Claude" },
      createdAt: NOW.toISOString(),
    });
    // The project itself stays unshared.
    expect(await projectForShareLink(db, note.token)).toBeNull();
    expect(await shareLinkOf(db, ana, projectId)).toBeNull();

    expect(
      (await sharedNotesOf(db, ana, projectId)).map((each) => each.token),
    ).toEqual([note.token]);
  });

  it("only an owner shares or turns one off; off stops the link at once", async () => {
    const { db, ana, projectId } = await setup();
    // bo works on it but doesn't own it.
    await db
      .collection(RECORD_COLLECTIONS.projects)
      .doc(projectId)
      .update({
        members: { ana: "owner", bo: "contributor" },
        memberIds: ["ana", "bo"],
      });
    const bo = personGrant("bo");
    await expect(
      shareNote(db, bo, projectId, { text: "Hi", links: [] }, NOW),
    ).rejects.toThrow("Only an owner of Glaze");
    expect(await sharedNotesOf(db, bo, projectId)).toEqual([]);

    const note = await shareNote(
      db,
      ana,
      projectId,
      { text: "Hi", links: [] },
      NOW,
    );
    expect(note.by).toEqual({ kind: "person" });
    await expect(
      turnOffSharedNote(db, bo, projectId, note.token),
    ).rejects.toThrow("Only an owner");
    await turnOffSharedNote(db, ana, projectId, note.token);
    expect(await noteForShareLink(db, note.token)).toBeNull();
  });

  it("goes with its project", async () => {
    const { db, ana, projectId } = await setup();
    const note = await shareNote(
      db,
      ana,
      projectId,
      { text: "Hi", links: [] },
      NOW,
    );
    await deleteProject(db, ana, projectId);
    expect(await noteForShareLink(db, note.token)).toBeNull();
  });
});
