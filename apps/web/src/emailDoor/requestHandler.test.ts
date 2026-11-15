import { describe, expect, it } from "vitest";

import type { RequestDoorInput } from "./contracts";
import { DOOR_INTENT_HANDLERS } from "./intents";
import {
  createDoorRequestHandler,
  ourLink,
  type DoorRequestDependencies,
} from "./requestHandler";

import type { Mailer } from "@/services/mailer";

const FIREBASE_LINK =
  "https://x.firebaseapp.com/__/auth/links?apiKey=K&oobCode=CODE&mode=signIn&lang=en&continueUrl=ignored";

function setup(over: Partial<DoorRequestDependencies> = {}) {
  const sent: Parameters<Mailer["send"]>[0][] = [];
  const created: unknown[] = [];
  const deps: DoorRequestDependencies = {
    isTrustedOrigin: () => true,
    identify: () => "ip:1",
    limitIp: async () => null,
    limitAddress: async () => null,
    limitGlobal: async () => null,
    store: {
      create: async (input, now) => {
        created.push(input);
        return {
          id: "A".repeat(24),
          ...input,
          createdAt: now,
          expiresAt: now,
          consumedByUid: null,
        };
      },
    },
    generateLink: async () => FIREBASE_LINK,
    mailer: async () => ({
      send: async (email) => void sent.push(email),
    }),
    origin: () => "https://buffaloprojects.com",
    production: true,
    now: () => new Date("2026-11-15T12:00:00Z"),
    ...over,
  };
  const post = (body: RequestDoorInput) =>
    createDoorRequestHandler(deps)(
      new Request("https://buffaloprojects.com/api/auth/door", {
        method: "POST",
        headers: { origin: "https://buffaloprojects.com" },
        body: JSON.stringify(body),
      }),
    );
  return { post, sent, created };
}

describe("POST /api/auth/door", () => {
  it("sends one email whose link stays on our domain and says sent", async () => {
    const { post, sent, created } = setup();
    const response = await post({
      email: "Jamie@Example.com",
      returnTo: "/jobs/1",
    });
    expect(await response.json()).toEqual({
      status: "sent",
      email: "jamie@example.com",
    });
    expect(created).toHaveLength(1);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.subject).toBe("Your Buffalo Projects link");
    expect(sent[0]?.text).toContain(
      `https://buffaloprojects.com/signin/link?door=${"A".repeat(24)}&apiKey=K&oobCode=CODE&mode=signIn&lang=en`,
    );
  });

  it("answers a filled honeypot like a person, without sending", async () => {
    const { post, sent } = setup();
    const response = await post({ email: "a@b.co", website: "x" });
    expect(response.status).toBe(200);
    expect(sent).toHaveLength(0);
  });

  it("refuses an intent nobody handles, a foreign origin, and a bad address", async () => {
    const { post } = setup();
    expect(
      (await post({ email: "a@b.co", intent: { kind: "nope", payload: 1 } }))
        .status,
    ).toBe(400);
    expect((await post({ email: "nope" })).status).toBe(400);
    const foreign = setup({ isTrustedOrigin: () => false });
    expect((await foreign.post({ email: "a@b.co" })).status).toBe(403);
  });

  it("stops at the first limit that trips, before storing or sending", async () => {
    const { post, sent, created } = setup({
      limitAddress: async () => new Response("slow down", { status: 429 }),
    });
    expect((await post({ email: "a@b.co" })).status).toBe(429);
    expect(created).toHaveLength(0);
    expect(sent).toHaveLength(0);
  });

  it("fails loudly in production without a mail provider, but only logs in development", async () => {
    const prod = setup({ mailer: async () => null });
    expect((await prod.post({ email: "a@b.co" })).status).toBe(502);
    const dev = setup({ mailer: async () => null, production: false });
    expect((await dev.post({ email: "a@b.co" })).status).toBe(200);
  });

  it("uses a fixed phrase from the intent's owner, never visitor words", async () => {
    DOOR_INTENT_HANDLERS["test-intent"] = async () => undefined;
    try {
      const { post, sent } = setup();
      await post({
        email: "a@b.co",
        intent: { kind: "test-intent", payload: "<script>" },
      });
      expect(sent[0]?.subject).toBe("Your Buffalo Projects link");
      expect(sent[0]?.text).not.toContain("script");
    } finally {
      delete DOOR_INTENT_HANDLERS["test-intent"];
    }
  });
});

describe("ourLink", () => {
  it("carries the one-time code onto our own address", () => {
    expect(ourLink(FIREBASE_LINK, "https://x.test/signin/link?door=D")).toBe(
      "https://x.test/signin/link?door=D&apiKey=K&oobCode=CODE&mode=signIn&lang=en",
    );
  });
});
