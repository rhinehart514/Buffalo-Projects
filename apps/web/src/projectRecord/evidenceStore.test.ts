import { describe, expect, it } from "vitest";

import { child, projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import { evidenceWriter, readingsRef } from "./evidenceStore";

import { createFirestoreFixture } from "@/test/firestoreFixture";

describe("evidenceWriter", () => {
  it("replaces the project's mark once in every commit", async () => {
    const { db, updated } = createFirestoreFixture();
    const mark = async () =>
      String((await readingsRef(db, "p1").get()).get("mark"));
    const writes: ((write: ReturnType<typeof evidenceWriter>) => void)[] = [
      (write) => {
        write.create("events", "e1", { a: 1 });
        write.create("events", "e2", { a: 1 });
      },
      (write) => write.set("sources", "s1", { a: 1 }),
      (write) => write.merge("sources", "s1", { b: 2 }),
      (write) => write.set("latest", "l1", { a: 1 }),
      (write) => write.update("events", "e1", { a: 2 }),
      (write) => write.delete("events", "e2"),
    ];
    const marks: string[] = [];
    for (const change of writes) {
      updated.length = 0;
      await db.runTransaction(async (tx) => {
        change(evidenceWriter(tx, db, "p1"));
      });
      expect(
        updated.filter(({ path }) => path.endsWith("/recordState/readings")),
      ).toHaveLength(1);
      marks.push(await mark());
    }
    expect(new Set(marks).size).toBe(writes.length);
    const source = child(db, "p1", RECORD_COLLECTIONS.sources, "s1");
    expect((await source.get()).data()).toEqual({ a: 1, b: 2 });
    const { docs } = await projectRef(db, "p1")
      .collection(RECORD_COLLECTIONS.events)
      .get();
    expect(docs.map((doc) => doc.data())).toEqual([{ a: 2 }]);
  });

  it("leaves the mark for source facts alone, and drops the readings kept under it", async () => {
    const { db, seed } = createFirestoreFixture();
    const commit = (
      change: (write: ReturnType<typeof evidenceWriter>) => void,
    ) =>
      db.runTransaction(async (tx) => {
        change(evidenceWriter(tx, db, "p1"));
      });
    const kept = async () => (await readingsRef(db, "p1").get()).data();
    seed(readingsRef(db, "p1").path, { mark: "m", own: {}, shown: {} });
    await commit((write) => write.set("facts", "s1", { a: 1 }));
    const first = await kept();
    expect(first).toEqual({ mark: "m", facts: expect.any(String) });
    await commit((write) => write.set("facts", "s1", { a: 2 }));
    expect((await kept())?.["facts"]).not.toBe(first?.["facts"]);
    // With anything else in the commit the mark goes too, whichever is first.
    for (const kinds of [
      ["facts", "events"],
      ["events", "facts"],
    ] as const) {
      const before = await kept();
      await commit((write) => {
        for (const kind of kinds) {
          write.set(kind, "x", { a: 1 });
        }
      });
      expect((await kept())?.["mark"]).not.toBe(before?.["mark"]);
    }
  });

  it("leaves the mark alone when nothing is written", async () => {
    const { db } = createFirestoreFixture();
    await db.runTransaction(async (tx) => {
      evidenceWriter(tx, db, "p1");
    });
    expect((await readingsRef(db, "p1").get()).exists).toBe(false);
  });
});

it("the test database refuses a write around the writer", async () => {
  const { db } = createFirestoreFixture();
  const event = child(db, "p1", RECORD_COLLECTIONS.events, "e1");
  await expect(event.set({ a: 1 })).rejects.toThrow("evidenceWriter()");
  await expect(
    db.runTransaction(async (tx) => {
      tx.set(event, { a: 1 });
    }),
  ).rejects.toThrow("evidenceWriter()");
  const batch = db.batch();
  batch.delete(event);
  await expect(batch.commit()).rejects.toThrow("evidenceWriter()");
  await expect(db.recursiveDelete(event)).rejects.toThrow("evidenceWriter()");
  await expect(db.recursiveDelete(event.parent)).rejects.toThrow(
    "evidenceWriter()",
  );
  // The whole project takes its mark with it.
  await db.recursiveDelete(projectRef(db, "p1"));
});
