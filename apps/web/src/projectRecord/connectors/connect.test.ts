import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { readBySource, RecordRuleBroken, sourceStandsBehind } from "../core";
import {
  changeProjectMembers,
  createProject,
  deleteProject,
  detachSource,
  leaveProjectRecords,
  listEvents,
  mintAgentKey,
  personGrant,
  verifyAgentKey,
} from "../store";

import { connectKeySource, readKeySource, refreshKeySources } from "./connect";
import { lastFour, open, seal } from "./seal";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const T0 = new Date("2026-12-14T15:00:00.000Z");
// Built at run time so no committed line looks like a real key to a scanner.
const fakeKey = (prefix: string, body: string) => `${prefix}_${body}`;
const STRIPE_KEY = fakeKey("rk_test", "51ABCdefGHIjklMNOpqrWXYZ");
const PLAUSIBLE_KEY = "plausible-stats-key-0123456789abcd";
const SECRET = "a-test-only-encryption-secret-of-48-characters!!";
const ana = personGrant("ana");

function secretDocs(
  values: ReturnType<typeof createFirestoreFixture>["values"],
) {
  return [...values.entries()].filter(([path]) =>
    path.startsWith("recordSourceSecrets/"),
  );
}

/** A fake Stripe: two paid charges and one failed, three customers. */
function stripe(status = 200) {
  return vi.fn(async (input: string | URL | Request) => {
    const url = new URL(String(input));
    if (status !== 200) {
      return Response.json({ error: {} }, { status });
    }
    if (url.pathname === "/v1/account") {
      return Response.json({ id: "acct_1Buffalo" });
    }
    if (url.pathname === "/v1/customers") {
      return Response.json({
        data: [{ id: "cus_1" }, { id: "cus_2" }, { id: "cus_3" }],
        has_more: false,
      });
    }
    return Response.json({
      data: [
        {
          id: "ch_1",
          amount: 1250,
          currency: "usd",
          created: Date.parse("2026-12-10T18:00:00Z") / 1000,
          livemode: false,
          paid: true,
          status: "succeeded",
        },
        {
          id: "ch_2",
          amount: 500,
          currency: "jpy",
          created: Date.parse("2026-12-12T18:00:00Z") / 1000,
          livemode: false,
          paid: true,
          status: "succeeded",
        },
        {
          id: "ch_3",
          amount: 900,
          currency: "usd",
          created: Date.parse("2026-12-13T18:00:00Z") / 1000,
          livemode: false,
          paid: false,
          status: "failed",
        },
      ],
      has_more: false,
    });
  });
}

function plausible() {
  return vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
    const body = z
      .object({ date_range: z.union([z.string(), z.array(z.string())]) })
      .parse(JSON.parse(String(init?.body)));
    if (!Array.isArray(body.date_range)) {
      return Response.json({ results: [{ dimensions: [], metrics: [4] }] });
    }
    return Response.json({
      results: [
        { dimensions: ["2026-12-12"], metrics: [40] },
        { dimensions: ["2026-12-13"], metrics: [1] },
        // Today: still moving, never written.
        { dimensions: ["2026-12-14"], metrics: [9] },
      ],
    });
  });
}

async function setup() {
  const fixture = createFirestoreFixture();
  const project = await createProject(
    fixture.db,
    ana,
    { name: "Puck", line: "", status: "active" },
    T0,
  );
  return { ...fixture, projectId: project.id };
}

beforeEach(() => {
  vi.stubEnv("SOURCE_KEYS_ENCRYPTION_KEY", "");
  vi.stubEnv("OAUTH_ENCRYPTION_KEY", SECRET);
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the seal", () => {
  it("opens only for the source it was sealed for", () => {
    const sealed = seal(STRIPE_KEY, "p1", "s1");
    expect(JSON.stringify(sealed)).not.toContain("ABCdef");
    expect(open(sealed, "p1", "s1")).toBe(STRIPE_KEY);
    expect(() => open(sealed, "p1", "s2")).toThrow();
    expect(lastFour(STRIPE_KEY)).toBe("WXYZ");
  });

  it("refuses to seal with no server secret, and a placeholder isn't one", () => {
    vi.stubEnv("OAUTH_ENCRYPTION_KEY", "generate_a_strong_random_key_here");
    expect(() => seal(STRIPE_KEY, "p1", "s1")).toThrow(/safely/u);
  });

  it("still opens an old seal after a dedicated secret is added", () => {
    const old = seal(STRIPE_KEY, "p1", "s1");
    vi.stubEnv("SOURCE_KEYS_ENCRYPTION_KEY", `${SECRET}-new`);
    expect(seal(STRIPE_KEY, "p1", "s1").kek).toBe("source-keys-v1");
    expect(open(old, "p1", "s1")).toBe(STRIPE_KEY);
  });
});

describe("connecting Stripe", () => {
  it("stores the key sealed, shows four characters, and writes paid charges as the source", async () => {
    const { db, values, projectId } = await setup();
    const { source, connection } = await connectKeySource(
      db,
      ana,
      projectId,
      { connector: "stripe", key: STRIPE_KEY },
      T0,
      { fetch: stripe() },
    );
    expect(source).toMatchObject({
      kind: "payments",
      key: "payments:stripe/acct_1buffalo/test",
      countsPublicly: false,
    });
    expect(connection).toMatchObject({ last4: "WXYZ", state: "reading" });
    expect(JSON.stringify(connection)).not.toContain(STRIPE_KEY);
    const stored = secretDocs(values);
    expect(stored).toHaveLength(1);
    expect(JSON.stringify(stored)).not.toContain("ABCdefGHI");

    const { events } = await listEvents(db, ana, projectId, { limit: 50 });
    const orders = events.filter((e) => e.kind === "order");
    expect(orders.map((e) => e.data)).toEqual(
      expect.arrayContaining([
        { amount: 12.5, currency: "USD", live: false },
        { amount: 500, currency: "JPY", live: false },
      ]),
    );
    expect(orders).toHaveLength(2);
    const customers = events.find((e) => e.kind === "measure");
    expect(customers?.data).toEqual({ name: "customers", value: 3, unit: "" });
    for (const event of [...orders, customers!]) {
      expect(event.actor).toEqual({
        kind: "source",
        sourceId: source.id,
        adapter: "stripe",
      });
      expect(readBySource(event, source)).toBe(true);
      // Private until the owner says it counts publicly.
      expect(sourceStandsBehind(event, source)).toBeNull();
    }
  });

  it("refuses a secret key before anything is stored or sent", async () => {
    const { db, values, projectId } = await setup();
    const fetch = stripe();
    await expect(
      connectKeySource(
        db,
        ana,
        projectId,
        {
          connector: "stripe",
          key: fakeKey("sk_live", "0123456789abcdefghij"),
        },
        T0,
        { fetch },
      ),
    ).rejects.toThrow(/can move money/u);
    expect(fetch).not.toHaveBeenCalled();
    expect(secretDocs(values)).toHaveLength(0);
  });

  it("fails closed when the server can't seal: not connected, nothing stored", async () => {
    vi.stubEnv("OAUTH_ENCRYPTION_KEY", "");
    const { db, values, projectId } = await setup();
    const fetch = stripe();
    await expect(
      connectKeySource(
        db,
        ana,
        projectId,
        { connector: "stripe", key: STRIPE_KEY },
        T0,
        { fetch },
      ),
    ).rejects.toThrow(RecordRuleBroken);
    expect(fetch).not.toHaveBeenCalled();
    expect(secretDocs(values)).toHaveLength(0);
    expect(
      [...values.keys()].some((path) => path.includes("/recordSources/")),
    ).toBe(false);
  });

  it("lets an agent connect only with the sources scope", async () => {
    const { db, projectId } = await setup();
    const minted = (scopes: ("read" | "record" | "sources")[]) =>
      mintAgentKey(db, "ana", { label: "koda", scopes, projectIds: null }, T0)
        .then(({ token }) => verifyAgentKey(db, token, T0))
        .then((grant) => grant!);
    await expect(
      connectKeySource(
        db,
        await minted(["read", "record"]),
        projectId,
        { connector: "stripe", key: STRIPE_KEY },
        T0,
        { fetch: stripe() },
      ),
    ).rejects.toThrow(/cannot sources/u);
    const { connection } = await connectKeySource(
      db,
      await minted(["read", "sources"]),
      projectId,
      { connector: "stripe", key: STRIPE_KEY },
      T0,
      { fetch: stripe() },
    );
    expect(connection.state).toBe("reading");
  });

  it("says to reconnect, in plain words, when Stripe stops accepting the key", async () => {
    const { db, projectId } = await setup();
    const { source } = await connectKeySource(
      db,
      ana,
      projectId,
      { connector: "stripe", key: STRIPE_KEY },
      T0,
      { fetch: stripe() },
    );
    const after = await readKeySource(db, source.id, T0, {
      fetch: stripe(401),
    });
    expect(after).toMatchObject({
      state: "reconnect",
      reason: expect.stringContaining("no longer accepts"),
    });
  });
});

describe("connecting Plausible", () => {
  it("writes one people-reached measure per finished day, never today, and twice adds nothing", async () => {
    const { db, projectId } = await setup();
    const fetch = plausible();
    const { source } = await connectKeySource(
      db,
      ana,
      projectId,
      {
        connector: "plausible",
        key: PLAUSIBLE_KEY,
        site: "https://www.puck.dev/",
      },
      T0,
      { fetch },
    );
    expect(source).toMatchObject({
      kind: "analytics",
      label: "www.puck.dev visitors",
    });
    const measures = (
      await listEvents(db, ana, projectId, { limit: 50 })
    ).events.filter((e) => e.kind === "measure");
    expect(measures.map((e) => e.data)).toEqual(
      expect.arrayContaining([
        { name: "people reached", value: 40, unit: "people" },
        { name: "people reached", value: 1, unit: "people" },
      ]),
    );
    expect(measures).toHaveLength(2);
    expect(measures.every((e) => readBySource(e, source))).toBe(true);

    await refreshKeySources(db, T0, { fetch });
    expect(
      (await listEvents(db, ana, projectId, { limit: 50 })).events.filter(
        (e) => e.kind === "measure",
      ),
    ).toHaveLength(2);
  });

  it("refuses a site Plausible doesn't know for the key", async () => {
    const { db, projectId } = await setup();
    await expect(
      connectKeySource(
        db,
        ana,
        projectId,
        { connector: "plausible", key: PLAUSIBLE_KEY, site: "nope.dev" },
        T0,
        { fetch: vi.fn(async () => Response.json({}, { status: 400 })) },
      ),
    ).rejects.toThrow(/no site called nope.dev/u);
  });
});

describe("withdrawing a key", () => {
  async function connected() {
    const fixture = await setup();
    const { source } = await connectKeySource(
      fixture.db,
      ana,
      fixture.projectId,
      { connector: "stripe", key: STRIPE_KEY },
      T0,
      { fetch: stripe() },
    );
    expect(secretDocs(fixture.values)).toHaveLength(1);
    return { ...fixture, source };
  }

  it("goes when the source is disconnected", async () => {
    const { db, values, projectId, source } = await connected();
    await detachSource(db, ana, projectId, source.id, T0);
    expect(secretDocs(values)).toHaveLength(0);
  });

  it("goes when the project is deleted", async () => {
    const { db, values, projectId } = await connected();
    await deleteProject(db, ana, projectId);
    expect(secretDocs(values)).toHaveLength(0);
  });

  it("goes with the account that brought it, even when the project stays", async () => {
    const { db, values, projectId } = await connected();
    await changeProjectMembers(
      db,
      ana,
      projectId,
      { add: { ben: "owner" } },
      T0,
    );
    await leaveProjectRecords(db, "ana", T0);
    expect(secretDocs(values)).toHaveLength(0);
  });

  it("goes with a person removed from the project", async () => {
    const { db, values, projectId } = await connected();
    await changeProjectMembers(
      db,
      ana,
      projectId,
      { add: { ben: "owner" } },
      T0,
    );
    await changeProjectMembers(
      db,
      personGrant("ben"),
      projectId,
      { remove: ["ana"] },
      T0,
    );
    expect(secretDocs(values)).toHaveLength(0);
  });
});
