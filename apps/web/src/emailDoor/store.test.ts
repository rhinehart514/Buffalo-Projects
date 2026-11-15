import type { DocumentData, Firestore } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import { DOOR_LINK_LIFETIME_MS } from "./contracts";
import { firestoreDoorStore } from "./store";

interface FakeSnapshot {
  exists: boolean;
  data(): DocumentData | undefined;
}

interface FakeRef {
  create(data: DocumentData): Promise<void>;
  get(): Promise<FakeSnapshot>;
  update(data: DocumentData): Promise<void>;
}

interface FakeTransaction {
  get(ref: FakeRef): Promise<FakeSnapshot>;
  update(ref: FakeRef, data: DocumentData): Promise<void>;
}

/** Firestore hands dates back as Timestamps; the store reads them with toDate. */
function asTimestamps(data: DocumentData): DocumentData {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => [
      key,
      value instanceof Date ? { toDate: () => value } : value,
    ]),
  );
}

// Just enough Firestore for one collection: documents, transactions, updates.
function fakeDb(): Firestore {
  const docs = new Map<string, DocumentData>();
  const doc = (id: string): FakeRef => ({
    async create(data) {
      if (docs.has(id)) {
        throw new Error("exists");
      }
      docs.set(id, { ...data });
    },
    async get() {
      const data = docs.get(id);
      return { exists: Boolean(data), data: () => data && asTimestamps(data) };
    },
    async update(data) {
      docs.set(id, { ...docs.get(id), ...data });
    },
  });
  const collection = { doc };
  const db = {
    collection: () => collection,
    runTransaction: async <T>(run: (t: FakeTransaction) => Promise<T>) =>
      run({
        get: (ref) => ref.get(),
        update: (ref, data) => ref.update(data),
      }),
  };
  // SAFETY: only the collection, document and transaction calls the store makes are faked.
  return db as Firestore;
}

const NOW = new Date("2026-11-15T12:00:00Z");

describe("firestoreDoorStore", () => {
  it("creates a request that lives for an hour", async () => {
    const store = firestoreDoorStore(fakeDb());
    const door = await store.create(
      {
        email: "a@b.co",
        intent: { kind: "account", payload: null },
        returnTo: "/jobs",
      },
      NOW,
    );
    expect(door.id).toMatch(/^[A-Za-z0-9_-]{20,64}$/u);
    expect(door.expiresAt.getTime() - NOW.getTime()).toBe(
      DOOR_LINK_LIFETIME_MS,
    );
  });

  it("claims once for the right address, and says 'again' to the same person", async () => {
    const store = firestoreDoorStore(fakeDb());
    const { id } = await store.create(
      {
        email: "a@b.co",
        intent: { kind: "account", payload: null },
        returnTo: "/jobs",
      },
      NOW,
    );
    expect((await store.claim(id, "a@b.co", "u1", NOW)).kind).toBe("consumed");
    expect((await store.claim(id, "a@b.co", "u1", NOW)).kind).toBe("again");
    expect((await store.claim(id, "a@b.co", "u2", NOW)).kind).toBe("gone");
  });

  it("refuses another address, an expired request, and a missing one", async () => {
    const store = firestoreDoorStore(fakeDb());
    const { id } = await store.create(
      {
        email: "a@b.co",
        intent: { kind: "account", payload: null },
        returnTo: "/jobs",
      },
      NOW,
    );
    expect((await store.claim(id, "other@b.co", "u1", NOW)).kind).toBe("gone");
    const later = new Date(NOW.getTime() + DOOR_LINK_LIFETIME_MS + 1);
    expect((await store.claim(id, "a@b.co", "u1", later)).kind).toBe("gone");
    expect((await store.claim("missing", "a@b.co", "u1", NOW)).kind).toBe(
      "gone",
    );
  });

  it("reopens a request whose intent failed so the same link can be retried", async () => {
    const store = firestoreDoorStore(fakeDb());
    const { id } = await store.create(
      {
        email: "a@b.co",
        intent: { kind: "account", payload: null },
        returnTo: "/jobs",
      },
      NOW,
    );
    await store.claim(id, "a@b.co", "u1", NOW);
    await store.release(id, "u1");
    expect((await store.claim(id, "a@b.co", "u1", NOW)).kind).toBe("consumed");
  });
});
