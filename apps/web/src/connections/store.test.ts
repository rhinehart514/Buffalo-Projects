import { beforeAll, describe, expect, it } from "vitest";

import {
  buildersWithConnections,
  createConnection,
  listConnections,
  openCredential,
  readSharedColumns,
  recordRead,
  removeConnection,
  setColumnSharing,
  updateConnection,
} from "./store";

import { decryptField } from "@/lib/tokenEncryption";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const SECRET = "rk_live_a1b2c3d4e5f6g7h8i9j0";

beforeAll(() => {
  process.env["OAUTH_ENCRYPTION_KEY"] = "test-encryption-key-for-connections";
});

async function stripe(fixture = createFirestoreFixture(), uid = "u1") {
  const view = await createConnection(
    uid,
    {
      provider: "stripe",
      label: "Stripe",
      secret: SECRET,
      hint: "live key …i9j0",
    },
    fixture.db,
    new Date("2026-11-13T12:00:00Z"),
  );
  return { fixture, view };
}

describe("a stored credential", () => {
  it("is encrypted at rest and comes back whole to the server that reads it", async () => {
    const { fixture, view } = await stripe();
    const stored = fixture.values.get(`builders/u1/connections/${view.id}`);
    expect(JSON.stringify(stored)).not.toContain(SECRET);
    expect(stored?.["sealed"]).toEqual(expect.any(String));
    // AES-256-GCM, bound to this account.
    expect(decryptField(stored?.["sealed"], "u1")).toBe(SECRET);
    expect(() => decryptField(stored?.["sealed"], "someone-else")).toThrow();
    expect(await openCredential("u1", view.id, fixture.db)).toMatchObject({
      secret: SECRET,
      view: { id: view.id, provider: "stripe" },
    });
  });

  it("never leaves the server: views carry no secret and no ciphertext", async () => {
    const { fixture, view } = await stripe();
    const sealed = fixture.values.get(`builders/u1/connections/${view.id}`)?.[
      "sealed"
    ];
    expect(view).not.toHaveProperty("sealed");
    const listed = await listConnections("u1", fixture.db);
    const text = JSON.stringify([view, listed]);
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain(sealed);
    expect(listed[0]).toMatchObject({
      hint: "live key …i9j0",
      lastReadAt: null,
      lastError: null,
      mappings: [],
    });
  });

  it("is another account's nothing", async () => {
    const { fixture, view } = await stripe();
    expect(await openCredential("u2", view.id, fixture.db)).toBeNull();
    expect(await listConnections("u2", fixture.db)).toEqual([]);
  });

  it("reports a credential it cannot decrypt without saying what it holds", async () => {
    const { fixture, view } = await stripe();
    fixture.seed(`builders/u1/connections/${view.id}`, {
      ...fixture.values.get(`builders/u1/connections/${view.id}`),
      sealed: "bm90LWEtcmVhbC1jaXBoZXJ0ZXh0LWF0LWFsbC1hdC1hbGw=",
    });
    expect(await openCredential("u1", view.id, fixture.db)).toBeNull();
  });
});

describe("what a connection records", () => {
  it("keeps its mapping, its last read and its last error", async () => {
    const { fixture, view } = await stripe();
    await updateConnection(
      "u1",
      view.id,
      { mappings: [{ external: "", name: "Stripe", repo: "me/app" }] },
      fixture.db,
    );
    await recordRead(
      "u1",
      view.id,
      { count: 3, error: null },
      fixture.db,
      new Date("2026-11-13T13:00:00Z"),
    );
    expect((await listConnections("u1", fixture.db))[0]).toMatchObject({
      mappings: [{ repo: "me/app" }],
      lastReadAt: "2026-11-13T13:00:00.000Z",
      lastResultCount: 3,
      lastError: null,
    });
    await recordRead(
      "u1",
      view.id,
      { count: 0, error: "Stripe didn't accept the key." },
      fixture.db,
      new Date("2026-11-14T13:00:00Z"),
    );
    expect((await listConnections("u1", fixture.db))[0]?.lastError).toEqual({
      at: "2026-11-14T13:00:00.000Z",
      message: "Stripe didn't accept the key.",
    });
  });

  it("forgets the credential and what it posted, and only that", async () => {
    const { fixture, view } = await stripe();
    fixture.seed("builders/u1/projectChecks/me~app~stripe-revenue", {
      analysis: "stripe-revenue",
      postedBy: { kind: "connection", id: view.id, name: "Stripe" },
    });
    fixture.seed("builders/u1/projectChecks/me~app~search", {
      analysis: "search",
      postedBy: { kind: "user", id: "u1", name: "Jo" },
    });
    await removeConnection("u1", view.id, fixture.db);
    expect(await listConnections("u1", fixture.db)).toEqual([]);
    expect(
      fixture.values.has("builders/u1/projectChecks/me~app~stripe-revenue"),
    ).toBe(false);
    expect(fixture.values.has("builders/u1/projectChecks/me~app~search")).toBe(
      true,
    );
  });

  it("finds every owner of a connection for the nightly read", async () => {
    const first = await stripe();
    const second = await stripe(first.fixture, "u2");
    expect(await buildersWithConnections(first.fixture.db)).toEqual([
      { uid: "u1", id: first.view.id },
      { uid: "u2", id: second.view.id },
    ]);
  });
});

describe("column sharing", () => {
  it("is team only until the owner shares the column, and can be taken back", async () => {
    const fixture = createFirestoreFixture();
    expect(await readSharedColumns("u1", fixture.db)).toEqual([]);
    await setColumnSharing("u1", "stripe-revenue", "link", fixture.db);
    await setColumnSharing("u1", "stripe-revenue", "link", fixture.db);
    expect(await readSharedColumns("u1", fixture.db)).toEqual([
      "stripe-revenue",
    ]);
    expect(await readSharedColumns("u2", fixture.db)).toEqual([]);
    await setColumnSharing("u1", "stripe-revenue", "team", fixture.db);
    expect(await readSharedColumns("u1", fixture.db)).toEqual([]);
  });
});
