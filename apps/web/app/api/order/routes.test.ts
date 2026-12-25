// @vitest-environment node
import { NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as pages from "@/projectRecord/orderPageStore";
import * as orders from "@/projectRecord/orderStore";
import * as store from "@/projectRecord/store";
import * as rateLimit from "@/services/http/rateLimit";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";

/**
 * Order pages through their real handlers. They sit behind ORDER_PAGES_OPEN:
 * off, every route answers 404 and no store call is made.
 */

const access = stubBuildRouteAccess();

const TOKEN = "t".repeat(32);
const KEY = "k".repeat(32);
const ORDER_ID = "a".repeat(64);
const content = {
  title: "December candles",
  about: "",
  items: [
    { id: "i1", name: "Candle", priceCents: 1250, note: "", soldOut: false },
  ],
  howToGet: "Pick up Saturday",
  lastDay: null,
  payNote: "",
  payUrl: null,
};
const read = {
  page: { draft: content, live: null, changed: true, url: null },
  canEdit: true,
  canOpen: true,
};
const yours = {
  projectName: "Glow",
  title: "December candles",
  items: [{ name: "Candle", priceCents: 1250, quantity: 1 }],
  totalCents: 1250,
  name: "Sam",
  contact: "sam@example.org",
  note: "",
  state: "new" as const,
  createdAt: "2026-12-18T15:00:00.000Z",
  updatedAt: "2026-12-18T15:00:00.000Z",
  howToGet: "Pick up Saturday",
  payNote: "",
  payUrl: null,
};
const spies = {
  read: vi.spyOn(pages, "readOrderPage").mockResolvedValue(read),
  save: vi.spyOn(pages, "saveOrderPageDraft").mockResolvedValue(read),
  move: vi.spyOn(pages, "moveOrderPage").mockResolvedValue(read),
  remove: vi.spyOn(pages, "deleteOrderPage").mockResolvedValue(undefined),
  open: vi.spyOn(pages, "pageByToken").mockResolvedValue({
    projectId: "p1",
    projectName: "Glow",
    page: content,
  }),
  orders: vi.spyOn(orders, "readOrders").mockResolvedValue([]),
  mark: vi.spyOn(orders, "markOrder").mockResolvedValue({
    ...yours,
    id: ORDER_ID,
    buyer: null,
  }),
  drop: vi.spyOn(orders, "deleteOrder").mockResolvedValue(undefined),
  place: vi.spyOn(orders, "placeOrder").mockResolvedValue(undefined),
  yours: vi.spyOn(orders, "readYourOrder").mockResolvedValue(yours),
  cancel: vi.spyOn(orders, "cancelYourOrder").mockResolvedValue(undefined),
  forget: vi.spyOn(orders, "deleteYourOrder").mockResolvedValue(undefined),
};
const enforce = vi.spyOn(rateLimit, "enforce").mockResolvedValue(null);

const owned = await import("../projects/[projectId]/order-page/route");
const one = await import("../projects/[projectId]/orders/[orderId]/route");
const link = await import("./[token]/route");
const mine = await import("./yours/[token]/route");

const at = "https://buffaloprojects.com/api";
const params = <T extends Record<string, string>>(value: T) => ({
  params: Promise.resolve(value),
});
const send = <T>(body: T, method = "POST", url = at) =>
  jsonRequest(url, JSON.stringify(body), method);
const ofProject = params({ projectId: "p1" });
const ofOrder = params({ projectId: "p1", orderId: ORDER_ID });
const ofPage = params({ token: TOKEN });
const ofBuyer = params({ token: KEY });

const written = {
  title: "December candles",
  items: [{ name: "Candle", price: 12.5 }],
  howToGet: "Pick up Saturday",
};
const order = {
  key: KEY,
  items: [{ id: "i1", name: "Candle", priceCents: 1250, quantity: 1 }],
  name: "Sam",
  contact: "sam@example.org",
};

const everyRoute = () =>
  Promise.all([
    owned.GET(new Request(at), ofProject),
    owned.PUT(send(written, "PUT"), ofProject),
    owned.POST(send({ move: "close" }), ofProject),
    owned.DELETE(new Request(at, { method: "DELETE" }), ofProject),
    one.PATCH(send({ state: "ready" }, "PATCH"), ofOrder),
    one.DELETE(new Request(at, { method: "DELETE" }), ofOrder),
    link.GET(new Request(at), ofPage),
    link.POST(send(order), ofPage),
    mine.GET(new Request(at), ofBuyer),
    mine.POST(send({ state: "cancelled" }), ofBuyer),
    mine.DELETE(new Request(at, { method: "DELETE" }), ofBuyer),
  ]);

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("ORDER_PAGES_OPEN", "1");
});
afterEach(() => vi.unstubAllEnvs());

describe("order page routes", () => {
  it("answer 404 and touch nothing while the gate is off", async () => {
    vi.stubEnv("ORDER_PAGES_OPEN", "");
    const answers = await everyRoute();
    expect(answers.map((answer) => answer.status)).toEqual(
      answers.map(() => 404),
    );
    for (const spy of Object.values(spies)) {
      expect(spy).not.toHaveBeenCalled();
    }
  });

  it("answer once the gate is on, and are never cached", async () => {
    const answers = await everyRoute();
    expect(answers.map((answer) => answer.status)).toEqual(
      answers.map(() => 200),
    );
    for (const answer of answers) {
      expect(answer.headers.get("Cache-Control")).toBe("private, no-store");
    }
  });

  it("need a sign-in for everything on the project's side", async () => {
    access.subject.mockResolvedValue(null);
    const answers = await everyRoute();
    expect(answers.slice(0, 6).map((answer) => answer.status)).toEqual(
      Array.from({ length: 6 }, () => 401),
    );
    expect(spies.orders).not.toHaveBeenCalled();
    access.subject.mockResolvedValue({
      uid: "builder-1",
      email: "builder@example.org",
      emailVerified: true,
      isAdmin: false,
    });
  });

  it("let an agent's key read and draft, and do nothing else", async () => {
    const key = vi.spyOn(store, "verifyAgentKey").mockResolvedValue({
      actor: {
        kind: "agent",
        keyId: "k1abcd",
        holderId: "builder-1",
        label: "koda",
      },
      principalId: "builder-1",
      scopes: ["read", "record", "sources", "manage"],
      projectIds: null,
    });
    const asAgent = (request: Request) => {
      request.headers.set(
        "Authorization",
        "Bearer bpk_k1abcd.secretsecretsecretsecret",
      );
      return request;
    };
    const status = async (answer: Promise<Response>) => (await answer).status;
    expect(await status(owned.GET(asAgent(new Request(at)), ofProject))).toBe(
      200,
    );
    expect(
      await status(owned.PUT(asAgent(send(written, "PUT")), ofProject)),
    ).toBe(200);
    expect(
      await status(
        owned.POST(asAgent(send({ move: "open", page: written })), ofProject),
      ),
    ).toBe(403);
    expect(
      await status(
        owned.DELETE(asAgent(new Request(at, { method: "DELETE" })), ofProject),
      ),
    ).toBe(403);
    expect(
      await status(
        one.PATCH(asAgent(send({ state: "ready" }, "PATCH")), ofOrder),
      ),
    ).toBe(403);
    expect(spies.move).not.toHaveBeenCalled();
    expect(spies.mark).not.toHaveBeenCalled();
    key.mockRestore();
  });
});

describe("a buyer's order", () => {
  it("is sent once it checks out, and says what is missing", async () => {
    await link.POST(send(order), ofPage);
    expect(spies.place).toHaveBeenCalledWith(
      expect.anything(),
      TOKEN,
      expect.objectContaining({ name: "Sam", key: KEY }),
      expect.any(Date),
    );
    const refused = await link.POST(send({ ...order, contact: "Sam" }), ofPage);
    expect(refused.status).toBe(400);
    expect(await refused.json()).toEqual({
      error: "Add an email address or a phone number",
    });
    expect(
      (await link.POST(send({ ...order, note: "x".repeat(20_000) }), ofPage))
        .status,
    ).toBe(400);
    expect(spies.place).toHaveBeenCalledTimes(1);
  });

  it("from a bot that filled the hidden box is answered and dropped", async () => {
    const answer = await link.POST(
      send({ ...order, website: "https://spam.example" }),
      ofPage,
    );
    expect(await answer.json()).toEqual({ ok: true });
    expect(spies.place).not.toHaveBeenCalled();
  });

  it("stops at the hourly limit for one address", async () => {
    enforce.mockResolvedValueOnce(
      NextResponse.json({ error: "Too many requests" }, { status: 429 }),
    );
    expect((await link.POST(send(order), ofPage)).status).toBe(429);
    expect(enforce).toHaveBeenCalledWith(
      "api.order-public",
      expect.stringMatching(/^ip:/u),
    );
    expect(spies.place).not.toHaveBeenCalled();
  });

  it("can only be cancelled by its link, never marked", async () => {
    expect((await mine.POST(send({ state: "done" }), ofBuyer)).status).toBe(
      400,
    );
    expect(spies.cancel).not.toHaveBeenCalled();
  });

  it("answers 404 for a page or an order that isn't there", async () => {
    spies.open.mockResolvedValueOnce(null);
    spies.yours.mockResolvedValueOnce(null);
    expect((await link.GET(new Request(at), ofPage)).status).toBe(404);
    expect((await mine.GET(new Request(at), ofBuyer)).status).toBe(404);
    spies.open.mockResolvedValueOnce("closed");
    expect(await (await link.GET(new Request(at), ofPage)).json()).toEqual({
      open: null,
    });
  });
});
