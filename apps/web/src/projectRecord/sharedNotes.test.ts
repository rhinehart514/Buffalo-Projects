// @vitest-environment node
import { SHARED_NOTE_LIMITS } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import {
  noteForShareLink,
  projectForShareLink,
  recordShareLinkOpen,
  sharedNotesOf,
  shareNote,
  shareLinkOf,
  turnOffSharedNote,
  turnOffShareLink,
  turnOnShareLink,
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
import { todayIso } from "@/time/buffaloDate";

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
      endsOn: null,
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

  it("opens through the evening of its last Buffalo day, then never", async () => {
    const { db, ana, projectId } = await setup();
    const note = await shareNote(
      db,
      ana,
      projectId,
      { text: "Hi", links: [], endsOn: "2026-12-20" },
      NOW,
    );
    expect(note.endsOn).toBe("2026-12-20");
    const opens = async (at: string) =>
      (await noteForShareLink(db, note.token, todayIso(new Date(at)))) !== null;
    // 11:30 pm on 12/20 in Buffalo is already 12/21 in UTC.
    expect(await opens("2026-12-21T04:30:00Z")).toBe(true);
    expect(await opens("2026-12-21T05:30:00Z")).toBe(false);
    expect(await sharedNotesOf(db, ana, projectId, "2026-12-20")).toHaveLength(
      1,
    );
    expect(await sharedNotesOf(db, ana, projectId, "2026-12-21")).toEqual([]);
  });

  it("refuses a day that has passed", async () => {
    const { db, ana, projectId } = await setup();
    const until = (endsOn: string) =>
      shareNote(db, ana, projectId, { text: "Hi", links: [], endsOn }, NOW);
    await expect(until("2026-12-17")).rejects.toMatchObject({
      code: "invalid",
    });
    expect((await until("2026-12-18")).endsOn).toBe("2026-12-18");
  });

  it("forgets the ones that ended when another is shared, and counts only the rest", async () => {
    const { db, ana, projectId } = await setup();
    const share = (endsOn: string | undefined, now: Date) =>
      shareNote(db, ana, projectId, { text: "Hi", links: [], endsOn }, now);
    const ended = await share("2026-12-18", NOW);
    for (let i = 1; i < SHARED_NOTE_LIMITS.perProject; i += 1) {
      await share(undefined, NOW);
    }
    await expect(share(undefined, NOW)).rejects.toThrow("turn some off first");
    const later = new Date("2026-12-19T15:00:00Z");
    await share(undefined, later);
    const kept = db.collection(RECORD_COLLECTIONS.shareLinks);
    expect((await kept.doc(ended.token).get()).exists).toBe(false);
    await expect(share(undefined, later)).rejects.toThrow(
      "turn some off first",
    );
  });

  it("stays apart from the project's own link, on or off", async () => {
    const { db, ana, projectId } = await setup();
    const note = await shareNote(
      db,
      ana,
      projectId,
      { text: "Hi", links: [], endsOn: "2026-12-20" },
      NOW,
    );
    const link = await turnOnShareLink(db, ana, projectId, NOW);
    expect(await turnOnShareLink(db, ana, projectId, NOW)).toBe(link);
    expect(await noteForShareLink(db, link)).toBeNull();
    // A note's link counts no opens; the project's counts someone else's.
    expect(await recordShareLinkOpen(db, note.token, NOW)).toBe(false);
    expect(await recordShareLinkOpen(db, link, NOW, "ana")).toBe(false);
    expect(await recordShareLinkOpen(db, link, NOW)).toBe(true);
    await turnOffShareLink(db, ana, projectId);
    expect(await projectForShareLink(db, link)).toBeNull();
    expect(await noteForShareLink(db, note.token, "2026-12-20")).not.toBeNull();
  });
});
