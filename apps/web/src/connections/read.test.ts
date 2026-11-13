import { beforeAll, describe, expect, it } from "vitest";

import {
  NOW,
  routed,
  stripeCharges,
  stripeSubscriptions,
  vercelLatest,
  vercelWeek,
} from "./fixtures";
import { connectionPoster, runAllConnections, runConnection } from "./read";
import { createConnection, listConnections, updateConnection } from "./store";

import { storedCheckSchema } from "@buffalo/schema";
import { listChecks } from "@/projectImport/store";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const KEY = "rk_live_a1b2c3d4e5f6g7h8i9j0";

beforeAll(() => {
  process.env["OAUTH_ENCRYPTION_KEY"] = "test-encryption-key-for-connections";
});

async function mapped(provider: "stripe" | "vercel") {
  const fixture = createFirestoreFixture();
  fixture.seed("builders/u1", { name: "Jo Builder" });
  const view = await createConnection(
    "u1",
    {
      provider,
      label: provider,
      secret: provider === "stripe" ? KEY : "A1b2C3d4E5f6G7h8I9j0K1l2",
      hint: "…",
    },
    fixture.db,
  );
  await updateConnection(
    "u1",
    view.id,
    {
      mappings:
        provider === "stripe"
          ? [{ external: "", name: "Stripe", repo: "me/app" }]
          : [{ external: "prj_1", name: "buffalo-app", repo: "me/app" }],
    },
    fixture.db,
  );
  return { fixture, id: view.id };
}

describe("reading a connection", () => {
  it("posts Results the server attributes to the connection, not to the owner or the request", async () => {
    const { fixture, id } = await mapped("stripe");
    const { fetchImpl } = routed({
      "/v1/charges": stripeCharges,
      "/v1/subscriptions": stripeSubscriptions,
    });
    const outcome = await runConnection("u1", id, {
      db: fixture.db,
      fetchImpl,
      now: NOW,
    });
    expect(outcome).toMatchObject({ ok: true, count: 3 });

    const checks = await listChecks("u1", fixture.db);
    expect(checks.map((check) => check.analysis).sort()).toEqual([
      "stripe-customers",
      "stripe-mrr",
      "stripe-revenue",
    ]);
    for (const check of checks) {
      expect(check.postedBy).toEqual({
        kind: "connection",
        id,
        name: "Stripe",
      });
      expect(check.runBy).toBe("Stripe");
      expect(storedCheckSchema.safeParse(check).success).toBe(true);
    }
    const [view] = await listConnections("u1", fixture.db);
    expect(view).toMatchObject({
      lastReadAt: NOW.toISOString(),
      lastResultCount: 3,
    });
    // Neither a Result nor the connection's record holds the key.
    expect(JSON.stringify([checks, view])).not.toContain(KEY);
  });

  it("posts Vercel's three readings the same way", async () => {
    const { fixture, id } = await mapped("vercel");
    const { fetchImpl } = routed({
      "/v6/deployments": (url: URL) =>
        url.searchParams.get("target") === "production"
          ? vercelLatest
          : vercelWeek,
    });
    const outcome = await runConnection("u1", id, {
      db: fixture.db,
      fetchImpl,
      now: NOW,
    });
    expect(outcome).toMatchObject({ ok: true, count: 2 });
    const checks = await listChecks("u1", fixture.db);
    expect(checks.every((check) => check.postedBy?.name === "Vercel")).toBe(
      true,
    );
  });

  it("says what went wrong in words and never with the key", async () => {
    const { fixture, id } = await mapped("stripe");
    const { fetchImpl } = routed({
      "/v1/charges": new Response("{}", { status: 401 }),
    });
    const outcome = await runConnection("u1", id, {
      db: fixture.db,
      fetchImpl,
      now: NOW,
    });
    expect(outcome).toEqual({
      ok: false,
      why: "Stripe didn't accept the key. It may have been revoked or expired; connect it again.",
    });
    const [view] = await listConnections("u1", fixture.db);
    expect(view?.lastError?.message).toBe(
      "Stripe didn't accept the key. It may have been revoked or expired; connect it again.",
    );
    expect(JSON.stringify(view)).not.toContain(KEY);
    expect(await listChecks("u1", fixture.db)).toEqual([]);
  });

  it("posts nothing until it is mapped to a project, and says so", async () => {
    const fixture = createFirestoreFixture();
    const view = await createConnection(
      "u1",
      { provider: "stripe", label: "Stripe", secret: KEY, hint: "…" },
      fixture.db,
    );
    const { fetchImpl, asked } = routed({});
    expect(
      await runConnection("u1", view.id, { db: fixture.db, fetchImpl }),
    ).toMatchObject({ ok: true, count: 0 });
    expect(asked).toEqual([]);
  });

  it("names the connection as itself", () => {
    expect(
      connectionPoster({
        id: "c1",
        provider: "vercel",
        label: "x",
        hint: "",
        mappings: [],
        connectedAt: NOW.toISOString(),
        lastReadAt: null,
        lastResultCount: 0,
        lastError: null,
      }),
    ).toEqual({ kind: "connection", id: "c1", name: "Vercel" });
  });
});

describe("the nightly read", () => {
  it("reads every connection inside its budget and skips the rest", async () => {
    const { fixture } = await mapped("stripe");
    const ran = await runAllConnections(-1, fixture.db);
    expect(ran).toEqual([
      { uid: "u1", id: expect.any(String), outcome: "skipped: out of time" },
    ]);
  });
});
