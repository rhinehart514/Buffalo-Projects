// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import { createWaitlistCountHandler, createWaitlistHandlers } from "./handler";
import { DELETE, GET, PATCH, POST } from "./route";

import type { NetworkSubject } from "@/lib/http/networkAuth";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const URL = "https://bp.test/api/waitlist";
const quiet = { onJoined: async () => {}, onAdmitted: async () => {} };

const maker: NetworkSubject = {
  uid: "u1",
  email: "maker@example.com",
  emailVerified: true,
  isAdmin: false,
};

function handlers(
  subject: NetworkSubject | null = maker,
  overrides: {
    limited?: Response;
    budgets?: string[];
    codes?: readonly string[];
  } = {},
) {
  const { db } = createFirestoreFixture();
  return createWaitlistHandlers({
    verify: async () => subject,
    limit: async (budget) => {
      overrides.budgets?.push(budget);
      return overrides.limited ?? null;
    },
    createdAt: async () => "2026-11-30T00:00:00.000Z",
    codes: () => overrides.codes ?? ["tuesday-1201"],
    store: { db, notices: quiet, openedAt: "2026-11-18T05:00:00.000Z" },
  });
}

const send = <T>(method: string, body?: T) =>
  new Request(URL, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe("/api/waitlist", () => {
  it("joins once, reads my entry and place, saves what I'm making, then lets me leave", async () => {
    const waitlist = handlers();
    expect(await (await waitlist.read(send("GET"))).json()).toEqual({
      entry: null,
    });

    const joined = await waitlist.join(send("POST", { source: "film" }));
    expect(joined.status).toBe(201);
    expect(joined.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await joined.json()).toMatchObject({
      joined: true,
      entry: { status: "waiting", place: 1, hasProject: false },
    });
    const again = await waitlist.join(send("POST"));
    expect(again.status).toBe(200);
    expect(await again.json()).toMatchObject({ joined: false });

    const saved = await waitlist.update(
      send("PATCH", {
        link: "maker.example.com",
        sentence: "Ceramics for restaurants",
        organization: "Clay Co",
      }),
    );
    expect(saved.status).toBe(200);
    expect(await saved.json()).toMatchObject({
      entry: {
        makingLink: "https://maker.example.com/",
        makingSentence: "Ceramics for restaurants",
        organization: "Clay Co",
        startingFresh: false,
      },
    });

    const mine = await (await waitlist.read(send("GET"))).json();
    expect(mine.entry).toMatchObject({ status: "waiting", place: 1 });

    const left = await waitlist.remove(send("DELETE"));
    expect(await left.json()).toEqual({ removed: true });
    expect(
      (await (await waitlist.read(send("GET"))).json()).entry,
    ).toMatchObject({ status: "removed", place: null, makingSentence: null });
  });

  it("lets me in with a room code on its own budget, and refuses a wrong one", async () => {
    const budgets: string[] = [];
    const waitlist = handlers(maker, { budgets });

    const wrong = await waitlist.redeem(send("POST", { code: "monday" }));
    expect(wrong.status).toBe(400);
    expect(await wrong.json()).toEqual({
      error: "That code didn’t work. Check it with whoever gave it to you.",
    });
    expect((await waitlist.redeem(send("POST", {}))).status).toBe(400);

    const right = await waitlist.redeem(send("POST", { code: "TUESDAY-1201" }));
    expect(right.status).toBe(200);
    expect(await right.json()).toMatchObject({
      entry: { status: "admitted", place: null },
    });
    expect(new Set(budgets)).toEqual(new Set(["code"]));
  });

  it("lets no one in by code while no code is set", async () => {
    const waitlist = handlers(maker, { codes: [] });
    expect((await waitlist.redeem(send("POST", { code: "" }))).status).toBe(
      400,
    );
    expect(
      (await waitlist.redeem(send("POST", { code: "tuesday-1201" }))).status,
    ).toBe(400);
  });

  it("refuses an answer the rules do not accept, with words a person can act on", async () => {
    const waitlist = handlers();
    await waitlist.join(send("POST"));
    const both = await waitlist.update(
      send("PATCH", { startingFresh: true, sentence: "A shop" }),
    );
    expect(both.status).toBe(400);
    expect((await both.json()).error).toMatch(/not both/u);
    const extra = await waitlist.update(send("PATCH", { email: "x@y.z" }));
    expect(extra.status).toBe(400);
    const unknownSource = await waitlist.join(send("POST", { source: "ads" }));
    expect(unknownSource.status).toBe(400);
  });

  it("says to join first before saving an answer", async () => {
    const response = await handlers().update(
      send("PATCH", { startingFresh: true }),
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: "Join the waitlist first.",
    });
  });

  it("needs a signed-in account with a verified email", async () => {
    const signedOut = await handlers(null).read(send("GET"));
    expect(signedOut.status).toBe(401);
    const unverified = await handlers({ ...maker, emailVerified: false }).join(
      send("POST"),
    );
    expect(unverified.status).toBe(403);
  });

  it("returns the limiter's answer when the caller must wait", async () => {
    const limited = new Response("{}", { status: 429 });
    expect((await handlers(maker, { limited }).join(send("POST"))).status).toBe(
      429,
    );
  });

  it("asks a signed-out visitor to sign in on the real routes", async () => {
    for (const response of [
      await GET(send("GET")),
      await POST(send("POST")),
      await PATCH(send("PATCH", {})),
      await DELETE(send("DELETE")),
    ]) {
      expect(response.status).toBe(401);
    }
  });
});

describe("/api/waitlist/count", () => {
  it("shows a real count only from 25 up, cached publicly", async () => {
    const below = await createWaitlistCountHandler({ count: async () => 24 })(
      new Request(`${URL}/count`),
    );
    expect(await below.json()).toEqual({ count: null });
    const enough = await createWaitlistCountHandler({ count: async () => 25 })(
      new Request(`${URL}/count`),
    );
    expect(await enough.json()).toEqual({ count: 25 });
    expect(enough.headers.get("Cache-Control")).toContain("s-maxage=300");
  });

  it("answers null, uncached, when the count can't be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const failed = await createWaitlistCountHandler({
      count: async () => {
        throw new Error("down");
      },
    })(new Request(`${URL}/count`));
    expect(await failed.json()).toEqual({ count: null });
    expect(failed.headers.get("Cache-Control")).toBe("no-store");
  });

  it("is rate limited per address", async () => {
    const limited = new Response("{}", { status: 429 });
    const response = await createWaitlistCountHandler({
      limit: async () => limited,
      count: async () => 99,
    })(new Request(`${URL}/count`));
    expect(response.status).toBe(429);
  });
});
