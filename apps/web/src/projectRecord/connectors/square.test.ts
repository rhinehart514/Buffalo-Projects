import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import {
  changeProjectMembers,
  createProject,
  deleteProject,
  detachSource,
  leaveProjectRecords,
  listEvents,
  personGrant,
  readProjectSources,
} from "../store";

import { connectKeySource, readKeySource } from "./connect";
import { signInOffers } from "./index";
import { finishSquare, startSquare } from "./squareSignIn";

import { readProjectReadings } from "@/projectRecord/readings";
import { createFirestoreFixture } from "@/test/firestoreFixture";
import { DAY_MS } from "@/time/duration";

const T0 = new Date("2026-12-14T15:00:00.000Z");
const later = (days: number) => new Date(T0.getTime() + days * DAY_MS);
const ana = personGrant("ana");

type Answer = Record<string, string | number | null>;
const day = (date: string, net: string, refunds: string, orders: string) => ({
  "Sales.local_reporting_timestamp.day": `${date}T00:00:00.000`,
  "Sales.net_sales": net,
  "Sales.refunds_by_amount_amount": refunds,
  "Sales.top_line_product_sales_count": orders,
});

/**
 * A made-up Square: hands out numbered tokens, knows which still work, and
 * answers with whatever totals the test sets.
 */
function square() {
  const shop = {
    days: [
      day("2026-12-11", "412.50", "0", "23"),
      day("2026-12-12", "80.00", "0", "4"),
    ] as Answer[],
    refunded: [] as Answer[],
    /** What the token endpoint answers when it won't renew. */
    renewal: 200,
    load: [] as Response[],
    merchant: 200,
    asked: [] as { path: string; body: string }[],
    revoked: [] as Record<string, unknown>[],
    issued: 0,
  };
  const run = vi.fn(
    async (input: string | URL | Request, init?: RequestInit) => {
      const { pathname } = new URL(String(input));
      const text = String(init?.body ?? "{}");
      shop.asked.push({ path: pathname, body: text });
      const body = z.record(z.string(), z.unknown()).parse(JSON.parse(text));
      if (pathname === "/oauth2/token") {
        if (body["grant_type"] === "refresh_token" && shop.renewal !== 200) {
          return Response.json({}, { status: shop.renewal });
        }
        shop.issued += 1;
        return Response.json({
          access_token: `access-${shop.issued}`,
          refresh_token: `refresh-${shop.issued}`,
          merchant_id: "MLA1",
        });
      }
      if (pathname === "/oauth2/revoke") {
        shop.revoked.push(body);
        return Response.json({ success: true });
      }
      if (pathname === "/v2/merchants/me") {
        return Response.json(
          {
            merchant: {
              id: "MLA1",
              currency: "USD",
              business_name: "Ana's Pierogi",
            },
          },
          { status: shop.merchant },
        );
      }
      const next = shop.load.shift();
      if (next) {
        return next;
      }
      return Response.json({
        data: text.includes("Sales.order_id") ? shop.refunded : shop.days,
      });
    },
  );
  return { ...shop, shop, run };
}

async function setup() {
  const fixture = createFirestoreFixture();
  const { id: projectId } = await createProject(
    fixture.db,
    ana,
    { name: "Pierogi stall", line: "", status: "active" },
    T0,
  );
  const { shop, run } = square();
  const deps = { fetch: run, wait: async () => undefined };
  // Ending happens after a transaction, with the server's own fetch.
  vi.stubGlobal("fetch", run);
  const signIn = async (at = T0, uid = "ana", project = projectId) => {
    const { url, cookie } = await startSquare(fixture.db, uid, project, at);
    const state = new URL(url).searchParams.get("state") ?? "";
    return finishSquare(
      fixture.db,
      cookie,
      new URLSearchParams({ code: "sq0cgp-code", state }),
      at,
      deps,
    );
  };
  const source = async () =>
    (await readProjectSources(fixture.db, ana, projectId)).sources[0]!;
  const sales = async () =>
    (await listEvents(fixture.db, ana, projectId, { limit: 100 })).events
      .filter((event) => event.kind === "order")
      .map((event) => event.title)
      .sort();
  const secrets = () =>
    [...fixture.values.entries()].filter(([path]) =>
      path.startsWith("recordSourceSecrets/"),
    );
  return { ...fixture, projectId, shop, deps, signIn, source, sales, secrets };
}

beforeEach(() => {
  vi.stubEnv("SOURCE_KEYS_ENCRYPTION_KEY", "");
  vi.stubEnv(
    "OAUTH_ENCRYPTION_KEY",
    "a-test-only-encryption-secret-of-48-characters!!",
  );
  vi.stubEnv("SQUARE_APPLICATION_ID", "sq0idp-made-up");
  vi.stubEnv("SQUARE_APPLICATION_SECRET", "made-up-app-secret");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("signing in at Square", () => {
  it("is offered only once both values are set", async () => {
    expect(signInOffers().map((offer) => offer.connector)).toEqual(["square"]);
    vi.stubEnv("SQUARE_APPLICATION_SECRET", "");
    expect(signInOffers()).toEqual([]);
    const { db, projectId } = await setup();
    await expect(startSquare(db, "ana", projectId, T0)).rejects.toThrow(
      /can’t be connected here yet/u,
    );
  });

  it("asks only to read totals, with a proof and a state that says nothing", async () => {
    const { db, projectId } = await setup();
    const { url, cookie } = await startSquare(db, "ana", projectId, T0);
    const params = new URL(url).searchParams;
    expect(params.get("scope")).toBe("REPORTING_READ MERCHANT_PROFILE_READ");
    expect(params.get("code_challenge")).toMatch(/^[\w-]{43}$/u);
    expect(url).not.toContain(projectId);
    // The cookie is sealed: it names neither the person nor the state.
    const read = Buffer.from(cookie, "base64url").toString("utf8");
    expect(read).not.toContain(projectId);
    expect(read).not.toContain(params.get("state"));
  });

  it("is for the project's owner", async () => {
    const { db, projectId } = await setup();
    await expect(startSquare(db, "bo", projectId, T0)).rejects.toThrow();
    await changeProjectMembers(
      db,
      ana,
      projectId,
      { add: { bo: "viewer" } },
      T0,
    );
    await expect(startSquare(db, "bo", projectId, T0)).rejects.toThrow();
  });

  it("keeps each day's takings and orders, and never who bought", async () => {
    const { signIn, sales, secrets, shop, values, source } = await setup();
    expect((await signIn()).outcome).toBe("connected");
    expect(await sales()).toEqual([
      "$412.50 from 23 orders",
      "$80.00 from 4 orders",
    ]);
    expect(await source()).toMatchObject({
      kind: "payments",
      label: "Square",
      countsPublicly: false,
    });
    const stored = JSON.stringify([...values.entries()]);
    expect(stored).not.toContain("access-1");
    expect(stored).not.toContain("refresh-1");
    expect(stored).not.toContain("Pierogi stall's");
    expect(stored).not.toContain("Ana's Pierogi");
    expect(secrets()).toHaveLength(1);
    // Only what was asked for: no customer, card, item or team member.
    for (const { body } of shop.asked) {
      expect(body).not.toMatch(/customer|card|item_name|team_member|buyer/iu);
    }
  });

  it("refuses a return that isn't this browser's, or came too late", async () => {
    const { db, projectId, deps, shop, secrets } = await setup();
    const { url, cookie } = await startSquare(db, "ana", projectId, T0);
    const state = new URL(url).searchParams.get("state") ?? "";
    const back = (value: string) =>
      new URLSearchParams({ code: "sq0cgp-code", state: value });
    const late = new Date(T0.getTime() + 11 * 60_000);
    for (const [held, params, at] of [
      [cookie, back("x".repeat(state.length)), T0],
      [undefined, back(state), T0],
      ["nonsense", back(state), T0],
      [cookie, back(state), late],
    ] as const) {
      expect(await finishSquare(db, held, params, at, deps)).toEqual({
        outcome: "failed",
        projectId: null,
      });
    }
    expect(shop.asked).toEqual([]);
    expect(secrets()).toEqual([]);
  });

  it("takes no for an answer", async () => {
    const { db, projectId, deps, shop } = await setup();
    const { url, cookie } = await startSquare(db, "ana", projectId, T0);
    const params = new URLSearchParams({
      error: "access_denied",
      state: new URL(url).searchParams.get("state") ?? "",
    });
    expect(await finishSquare(db, cookie, params, T0, deps)).toEqual({
      outcome: "cancelled",
      projectId,
    });
    expect(shop.asked).toEqual([]);
  });

  it("ends a yes it can't use, and leaves another project's alone", async () => {
    const { db, signIn, shop, secrets } = await setup();
    shop.merchant = 500;
    expect((await signIn()).outcome).toBe("failed");
    expect(shop.revoked).toEqual([
      expect.objectContaining({
        access_token: "access-1",
        revoke_only_access_token: false,
      }),
    ]);
    shop.merchant = 200;
    await signIn();
    const other = await createProject(
      db,
      personGrant("bo"),
      { name: "Same stall", line: "", status: "active" },
      T0,
    );
    expect((await signIn(T0, "bo", other.id)).outcome).toBe("taken");
    expect(shop.revoked.at(-1)).toMatchObject({
      access_token: "access-3",
      revoke_only_access_token: true,
    });
    expect(secrets()).toHaveLength(1);
  });
});

describe("reading Square", () => {
  it("counts orders as sales, on the days they were made", async () => {
    const { db, projectId, signIn } = await setup();
    await signIn();
    const read = await readProjectReadings(db, ana, projectId, T0, {
      privateSources: true,
    });
    expect(read.lanes.sold.reduce((a, b) => a + b, 0)).toBe(27);
    expect(read.square).toBe("only");
    expect(read.evidence.all.counts).toEqual([
      { kind: "order", source: "payments", n: 27 },
    ]);
  });

  it("leaves out refunds, and corrects a day a refund changed later", async () => {
    const { db, signIn, shop, sales, source, deps } = await setup();
    await signIn();
    shop.days = [day("2026-12-11", "412.50", "12.50", "23")];
    shop.refunded = [
      {
        ...day("2026-12-11", "12.50", "12.50", "1"),
        "Sales.order_id": "order-1",
      },
    ];
    await readKeySource(db, (await source()).id, later(1), deps);
    // Less the refund and its order; the day given back whole is gone.
    expect(await sales()).toEqual(["$400.00 from 22 orders"]);
  });

  it("keeps the seller's own currency", async () => {
    const { signIn, sales, shop, deps } = await setup();
    const plain = deps.fetch.getMockImplementation()!;
    deps.fetch.mockImplementation(async (input, init) =>
      String(input).endsWith("/v2/merchants/me")
        ? Response.json({ merchant: { id: "MLA1", currency: "CAD" } })
        : plain(input, init),
    );
    shop.days = [day("2026-12-11", "20.00", "0", "1")];
    await signIn();
    expect(await sales()).toEqual([
      expect.stringMatching(/^CA\$20\.00 from 1 order$/u),
    ]);
  });

  it("waits while Square adds up, and says so when it never finishes", async () => {
    const { signIn, shop, sales, db, source, deps } = await setup();
    const adding = () => Response.json({ error: "Continue wait" });
    shop.load = [adding(), adding()];
    await signIn();
    expect(await sales()).toHaveLength(2);
    shop.load = Array.from({ length: 5 }, adding);
    expect(
      await readKeySource(db, (await source()).id, later(1), deps),
    ).toMatchObject({
      state: "failing",
      reason: expect.stringContaining("still adding up"),
    });
    // What was read before stands.
    expect(await sales()).toHaveLength(2);
  });

  it("renews before Square asks it to, and keeps the new sign-in", async () => {
    const { db, signIn, shop, source, deps } = await setup();
    await signIn();
    await readKeySource(db, (await source()).id, later(1), deps);
    expect(shop.issued).toBe(1);
    await readKeySource(db, (await source()).id, later(7), deps);
    expect(shop.issued).toBe(2);
    expect(shop.asked.at(-1)?.path).toBe("/reporting/v1/load");
    await readKeySource(db, (await source()).id, later(14), deps);
    expect(
      shop.asked.filter(({ body }) => body.includes("refresh-2")),
    ).toHaveLength(1);
  });

  it("asks the person to sign in again when Square won't renew", async () => {
    const { db, signIn, shop, source, deps } = await setup();
    await signIn();
    shop.renewal = 401;
    expect(
      await readKeySource(db, (await source()).id, later(7), deps),
    ).toMatchObject({ state: "reconnect" });
    // Signing in again picks the same source up and drops the old token only.
    shop.renewal = 200;
    expect((await signIn(later(8))).outcome).toBe("connected");
    expect(shop.revoked.at(-1)).toMatchObject({
      access_token: "access-1",
      revoke_only_access_token: true,
    });
    expect(
      await readKeySource(db, (await source()).id, later(8), deps),
    ).toMatchObject({ state: "reading" });
  });

  it("uses the other read's renewal when two happen at once", async () => {
    const { db, signIn, source, deps, shop } = await setup();
    await signIn();
    const { id } = await source();
    // Another read gets there while this one is asking Square to renew.
    const plain = deps.fetch.getMockImplementation()!;
    let other: Awaited<ReturnType<typeof readKeySource>> = null;
    deps.fetch.mockImplementation(async (input, init) => {
      if (String(init?.body).includes("refresh_token")) {
        deps.fetch.mockImplementation(plain);
        other = await readKeySource(db, id, later(7), deps);
      }
      return plain(input, init);
    });
    const one = await readKeySource(db, id, later(7), deps);
    expect([one?.state, other!.state]).toEqual(["reading", "reading"]);
    expect(shop.revoked).toHaveLength(1);
    // Whatever wasn't kept was ended, never the whole sign-in.
    for (const ended of shop.revoked) {
      expect(ended["revoke_only_access_token"]).toBe(true);
    }
  });
});

describe("ending it at Square", () => {
  const whole = { merchant_id: "MLA1", revoke_only_access_token: false };

  it("when the source is removed", async () => {
    const { db, projectId, signIn, shop, secrets, source } = await setup();
    await signIn();
    await detachSource(db, ana, projectId, (await source()).id, later(1));
    expect(shop.revoked).toEqual([expect.objectContaining(whole)]);
    expect(secrets()).toEqual([]);
  });

  it("when the project is deleted", async () => {
    const { db, projectId, signIn, shop, secrets } = await setup();
    await signIn();
    await deleteProject(db, ana, projectId);
    expect(shop.revoked).toEqual([expect.objectContaining(whole)]);
    expect(secrets()).toEqual([]);
  });

  it("when the person deletes their account", async () => {
    const { db, signIn, shop, secrets } = await setup();
    await signIn();
    await leaveProjectRecords(db, "ana", later(1));
    expect(shop.revoked).toEqual([expect.objectContaining(whole)]);
    expect(secrets()).toEqual([]);
  });

  it("when the one who signed in leaves the project", async () => {
    const { db, projectId, signIn, shop, secrets } = await setup();
    await changeProjectMembers(
      db,
      ana,
      projectId,
      { add: { bo: "owner" } },
      T0,
    );
    await signIn(T0, "bo");
    await changeProjectMembers(
      db,
      ana,
      projectId,
      { remove: ["bo"] },
      later(1),
    );
    expect(shop.revoked).toEqual([expect.objectContaining(whole)]);
    expect(secrets()).toEqual([]);
  });

  it("and Square being down never stops any of it", async () => {
    const { db, projectId, signIn, secrets } = await setup();
    await signIn();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("down");
      }),
    );
    await deleteProject(db, ana, projectId);
    expect(secrets()).toEqual([]);
  });
});

it("draws Square beside Stripe when a project sells through both", async () => {
  const { db, projectId, signIn, deps } = await setup();
  await signIn();
  const plain = deps.fetch.getMockImplementation()!;
  await connectKeySource(
    db,
    ana,
    projectId,
    { connector: "stripe", key: ["rk_test", "51ABCdefGHIjkl"].join("_") },
    T0,
    {
      fetch: async (input, init) => {
        const { hostname, pathname } = new URL(String(input));
        return hostname !== "api.stripe.com"
          ? plain(input, init)
          : pathname === "/v1/account"
            ? Response.json({ id: "acct_1" })
            : Response.json({ data: [], has_more: false });
      },
    },
  );
  expect(
    (
      await readProjectReadings(db, ana, projectId, T0, {
        privateSources: true,
      })
    ).square,
  ).toBe("beside");
});
