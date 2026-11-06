// @vitest-environment node
import { describe, expect, it } from "vitest";
import { FieldValue } from "firebase-admin/firestore";
import { createFirestoreFixture } from "./firestoreFixture";

describe("Firestore boundary fixture", () => {
  it("removes deleted fields without erasing unrelated record data", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("records/existing", {
      retained: true,
      token: "secret",
      old: 1,
    });
    await fixture.db
      .doc("records/existing")
      .update({ token: FieldValue.delete() });
    await fixture.db.runTransaction(async (tx) => {
      tx.set(
        fixture.db.doc("records/existing"),
        { old: FieldValue.delete() },
        { merge: true },
      );
    });
    expect(fixture.values.get("records/existing")).toEqual({ retained: true });
  });
  it("rolls back all writes when a transaction rejects", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("records/existing", { value: 1 });
    await expect(
      fixture.db.runTransaction(async (tx) => {
        tx.update(fixture.db.doc("records/existing"), { value: 2 });
        tx.create(fixture.db.doc("records/new"), { value: 3 });
        throw new Error("failed operation");
      }),
    ).rejects.toThrow("failed operation");
    expect([...fixture.values]).toEqual([["records/existing", { value: 1 }]]);
    expect(fixture.created).toEqual([]);
    expect(fixture.updated).toEqual([]);
  });
  it("rejects create collisions without retaining earlier writes", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("records/existing", { value: 1 });
    await expect(
      fixture.db.runTransaction(async (tx) => {
        tx.create(fixture.db.doc("records/new"), { value: 3 });
        tx.create(fixture.db.doc("records/existing"), { value: 2 });
      }),
    ).rejects.toThrow("already exists");
    expect([...fixture.values]).toEqual([["records/existing", { value: 1 }]]);
    expect(fixture.created).toEqual([]);
  });
  it("honors merge sets on existing documents", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("records/existing", { retained: true, value: 1 });
    await fixture.db.runTransaction(async (tx) => {
      tx.set(fixture.db.doc("records/existing"), { value: 2 }, { merge: true });
    });
    expect(fixture.values.get("records/existing")).toEqual({
      retained: true,
      value: 2,
    });
  });
});
