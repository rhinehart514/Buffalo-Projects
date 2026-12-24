import { describe, expect, it } from "vitest";

import { listFeedback, sendFeedback } from "./feedbackStore";

import { createFirestoreFixture } from "@/test/firestoreFixture";

describe("feedback notes", () => {
  it("stores a note and reads back only that person's, newest first", async () => {
    const fixture = createFirestoreFixture();
    const db = fixture.db;
    await sendFeedback(
      db,
      "u1",
      { kind: "idea", text: "One" },
      new Date("2026-12-15T10:00:00Z"),
    );
    await sendFeedback(
      db,
      "u2",
      { kind: "broken", text: "Other" },
      new Date("2026-12-15T11:00:00Z"),
    );
    await sendFeedback(
      db,
      "u1",
      { kind: "broken", text: "Two" },
      new Date("2026-12-16T10:00:00Z"),
    );
    expect([...fixture.values.values()][0]).toMatchObject({
      uid: "u1",
      kind: "idea",
      reply: null,
    });
    const notes = await listFeedback(db, "u1");
    expect(notes.map((note) => note.text)).toEqual(["Two", "One"]);
  });

  it("carries a reply once someone writes one", async () => {
    const fixture = createFirestoreFixture();
    const db = fixture.db;
    await sendFeedback(
      db,
      "u1",
      { kind: "idea", text: "Snooze a project" },
      new Date("2026-12-15T10:00:00Z"),
    );
    const [[path, sent] = ["", {}]] = fixture.values;
    fixture.seed(path, {
      ...sent,
      reply: { text: "Yes", by: "Jacob", at: "2026-12-16T05:00:00Z" },
    });
    const [note] = await listFeedback(db, "u1");
    expect(note?.reply?.by).toBe("Jacob");
  });
});
