// @vitest-environment node
import { createHmac } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import {
  CallbackRefused,
  eventCallsFor,
  sendEventCalls,
  subscribeInputSchema,
} from "./eventCalls";
import {
  type EventPage,
  type EventQuery,
  type EventReads,
  NoSuchThing,
} from "./eventTypes";

import type { PublicNetwork } from "@/lib/http/publicFetch";
import { RECORD_COLLECTIONS } from "@/projectRecord/collectionsStore";
import type { ActorGrant } from "@/projectRecord/core";
import {
  mintAgentKey,
  revokeAgentKey,
  verifyAgentKey,
} from "@/projectRecord/store";
import { markOf } from "@/lib/markOf";
import { createFirestoreFixture } from "@/test/firestoreFixture";
import { DAY_MS } from "@/time/duration";

const NOW = new Date("2026-12-25T15:00:00Z");
const daysOn = (days: number) => new Date(NOW.getTime() + days * DAY_MS);
const SECRET_BYTES = Buffer.alloc(32, 7);
const SECRET = `whsec_${SECRET_BYTES.toString("base64")}`;
const URL_GIVEN = "https://hooks.example.com/mcp/1";

beforeEach(() => vi.stubEnv("OAUTH_ENCRYPTION_KEY", "k".repeat(40)));
afterEach(() => vi.unstubAllEnvs());

interface Sent {
  readonly url: string;
  readonly headers: Headers;
  readonly body: string;
}

/** An address that behaves, unless a test says how it doesn't. */
function receiver(
  answer: (body: string) => Response | null = () => null,
): PublicNetwork & { sent: Sent[] } {
  const sent: Sent[] = [];
  return {
    sent,
    lookupAddresses: async () => [{ address: "93.184.216.34", family: 4 }],
    connect: async (url, { headers, body = "" }) => {
      sent.push({ url, headers: new Headers(headers), body });
      const special = answer(body);
      if (special) {
        return special;
      }
      const { challenge } = z
        .object({ challenge: z.string().optional() })
        .parse(JSON.parse(body));
      return challenge
        ? Response.json({ challenge })
        : new Response(null, { status: 204 });
    },
  };
}

/** News that is a list of words, told in order; the cursor is how many. */
function list(words: string[]) {
  const page = ({ cursor, limit }: EventQuery): EventPage => {
    const from = cursor === null ? words.length : Number(cursor);
    const told = words.slice(from, from + limit);
    return {
      events: told.map((word) => ({
        eventId: `scout_${markOf(16, word)}`,
        name: "buffalo.scout",
        timestamp: NOW.toISOString(),
        data: { title: word },
      })),
      cursor: String(from + told.length),
      truncated: false,
      hasMore: from + told.length < words.length,
    };
  };
  return page;
}

const readsOf =
  (words: string[], over: Partial<EventReads> = {}) =>
  (): EventReads => ({
    mayRead: true,
    week: false,
    scout: true,
    readNews: async () => {
      throw new Error("not the week");
    },
    readScout: async ({ cursor, limit }) => {
      const page = list(words)({ cursor, limit });
      return {
        told: page.events.map(({ data }) => ({
          key: "buyer:x",
          kind: "buyer",
          organization: "Test",
          url: null,
          sourceUrl: null,
          facts: [],
          closesOn: null,
          checkedAt: null,
          mark: String(Object.values(data)[0]),
          title: String(Object.values(data)[0]),
        })),
        cursor: page.cursor,
        more: page.hasMore,
        missed: false,
      };
    },
    ...over,
  });

const subscription = (
  over: Partial<z.input<typeof subscribeInputSchema>> = {},
) =>
  subscribeInputSchema.parse({
    name: "buffalo.scout",
    arguments: { project: "p1" },
    delivery: { mode: "webhook", url: URL_GIVEN, secret: SECRET },
    ...over,
  });

async function setup(words: string[] = []) {
  const fixture = createFirestoreFixture();
  const { db } = fixture;
  const { key, token } = await mintAgentKey(
    db,
    "ana",
    { label: "ChatGPT", scopes: ["read"], projectIds: null },
    NOW,
  );
  const grant: ActorGrant = (await verifyAgentKey(db, token, NOW))!;
  const keep = (
    network: PublicNetwork,
    input = subscription(),
    now = NOW,
    who = grant,
  ) =>
    eventCallsFor(db, who, now, network)!.keep(input, async (query) =>
      list(words)(query),
    );
  const held = () =>
    [...fixture.values.entries()].filter(([path]) =>
      path.startsWith(`${RECORD_COLLECTIONS.eventCalls}/`),
    );
  return { ...fixture, key, grant, keep, held, words };
}

describe("signing up to be called", () => {
  it("keeps an address only once it repeats a signed one-time word", async () => {
    const { keep, held } = await setup();
    const network = receiver();
    const answer = await keep(network);
    expect(answer).toMatchObject({
      id: expect.stringMatching(/^sub_[a-f0-9]{32}$/u),
      refreshBefore: daysOn(7).toISOString(),
      cursor: "0",
      truncated: false,
    });
    const [asked] = network.sent;
    expect(JSON.parse(asked!.body)).toMatchObject({ type: "verification" });
    expectSigned(asked!);
    expect(held()).toHaveLength(1);
    // The secret is sealed, never as it was sent.
    expect(JSON.stringify(held())).not.toContain(SECRET.slice(6));
  });

  it("keeps nothing when the address says something else, errors, or moves elsewhere", async () => {
    const { keep, held } = await setup();
    for (const [answer, reason] of [
      [() => Response.json({ challenge: "x" }), "challenge_failed"],
      [() => new Response("hello"), "challenge_failed"],
      [() => new Response(null, { status: 404 }), "http_4xx"],
      [() => new Response(null, { status: 503 }), "http_5xx"],
      [
        () =>
          new Response(null, {
            status: 307,
            headers: { location: "https://elsewhere.example.com/" },
          }),
        "http_4xx",
      ],
    ] as const) {
      const network = receiver(answer);
      await expect(keep(network)).rejects.toMatchObject({ reason });
      expect(network.sent).toHaveLength(1);
    }
    expect(held()).toEqual([]);
  });

  it("never reaches a private address or one that isn't https", async () => {
    const { keep } = await setup();
    const network = receiver();
    await expect(
      keep({
        ...network,
        lookupAddresses: async () => [{ address: "10.0.0.8", family: 4 }],
      }),
    ).rejects.toBeInstanceOf(CallbackRefused);
    for (const url of [
      "https://169.254.169.254/latest",
      "https://localhost/x",
      "https://[::1]/x",
    ]) {
      await expect(
        keep(
          network,
          subscription({ delivery: { mode: "webhook", url, secret: SECRET } }),
        ),
      ).rejects.toBeInstanceOf(CallbackRefused);
    }
    expect(network.sent).toEqual([]);
    expect(() =>
      subscription({
        delivery: {
          mode: "webhook",
          url: "http://hooks.example.com",
          secret: SECRET,
        },
      }),
    ).toThrow();
    expect(() =>
      subscription({
        delivery: { mode: "webhook", url: URL_GIVEN, secret: "whsec_c2hvcnQ=" },
      }),
    ).toThrow();
  });

  it("renews in place without asking the address again or losing its spot", async () => {
    const { keep, held, words, db } = await setup();
    const network = receiver();
    const first = await keep(network);
    words.push("one");
    await sendEventCalls(db, readsOf(words), NOW, network);
    const again = await keep(network, subscription({ cursor: "0" }), daysOn(3));
    expect(again).toMatchObject({
      id: first.id,
      cursor: "1",
      refreshBefore: daysOn(10).toISOString(),
    });
    expect(held()).toHaveLength(1);
    expect(
      network.sent.filter(({ body }) => body.includes("verification")),
    ).toHaveLength(1);
  });

  it("takes twenty for one person and refuses the next", async () => {
    const { keep } = await setup();
    const network = receiver();
    const at = (n: number) => subscription({ arguments: { project: `p${n}` } });
    for (let n = 0; n < 20; n += 1) {
      await keep(network, at(n));
    }
    await expect(keep(network, at(20))).rejects.toMatchObject({
      name: "TooManyCalls",
    });
    await keep(network, at(3));
  });

  it("isn't for a key we couldn't check again later", async () => {
    const { keep, grant } = await setup();
    await expect(
      keep(receiver(), subscription(), NOW, {
        ...grant,
        actor: {
          kind: "agent",
          keyId: "account-key",
          holderId: "ana",
          label: "Account key",
        },
      }),
    ).rejects.toBeInstanceOf(NoSuchThing);
  });

  it("stops when asked, whatever order the arguments come in, and twice is fine", async () => {
    const { keep, held, db, grant } = await setup();
    await keep(
      receiver(),
      subscription({ arguments: { a: 1, project: "p1" } }),
    );
    const calls = eventCallsFor(db, grant, NOW)!;
    const same = {
      name: "buffalo.scout",
      arguments: { project: "p1", a: 1 },
      delivery: { url: URL_GIVEN },
    };
    await calls.stop(same);
    await calls.stop(same);
    expect(held()).toEqual([]);
  });
});

describe("calling", () => {
  it("sends each new thing once, signed, oldest first, then nothing", async () => {
    const { keep, db, words } = await setup(["old"]);
    const network = receiver();
    const { id } = await keep(network);
    words.push("one", "two");
    network.sent.length = 0;
    await expect(
      sendEventCalls(db, readsOf(words), NOW, network),
    ).resolves.toEqual({ events: 2, outcomes: { sent: 1 } });
    expect(network.sent.map(({ body }) => JSON.parse(body).data.title)).toEqual(
      ["one", "two"],
    );
    for (const each of network.sent) {
      expectSigned(each);
      expect(each.headers.get("x-mcp-subscription-id")).toBe(id);
      expect(each.headers.get("webhook-id")).toBe(
        JSON.parse(each.body).eventId,
      );
    }
    await sendEventCalls(db, readsOf(words), NOW, network);
    expect(network.sent).toHaveLength(2);
  });

  it("sends what an address refused again, under the same id, and skips what it will never take", async () => {
    const { keep, db, words } = await setup();
    await keep(receiver());
    words.push("one", "two");
    let status = 500;
    const network = receiver(() => new Response(null, { status }));
    await expect(
      sendEventCalls(db, readsOf(words), NOW, network),
    ).resolves.toMatchObject({ events: 0, outcomes: { failed: 1 } });
    status = 410;
    await sendEventCalls(db, readsOf(words), NOW, network);
    expect(network.sent.map(({ body }) => JSON.parse(body).data.title)).toEqual(
      ["one", "one", "two"],
    );
    const [first, second] = network.sent;
    expect(first!.headers.get("webhook-id")).toBe(
      second!.headers.get("webhook-id"),
    );
  });

  it("gives up on an address after three days of failing", async () => {
    const { keep, db, words, held } = await setup();
    await keep(receiver());
    words.push("one");
    const down = receiver(() => new Response(null, { status: 502 }));
    await sendEventCalls(db, readsOf(words), NOW, down);
    await sendEventCalls(db, readsOf(words), daysOn(2), down);
    expect(held()).toHaveLength(1);
    await sendEventCalls(db, readsOf(words), daysOn(4), down);
    expect(held()).toEqual([]);
  });

  it("sends nothing and forgets it once the key is revoked, it ran out, the gate closed or the project is out of reach", async () => {
    const cases: ((ready: Awaited<ReturnType<typeof setup>>) => Promise<{
      reads?: Partial<EventReads>;
      now?: Date;
    }>)[] = [
      async ({ db, key }) => {
        await revokeAgentKey(db, "ana", key.id, NOW);
        return {};
      },
      async () => ({ now: daysOn(8) }),
      async () => ({ reads: { scout: false } }),
      async () => ({ reads: { mayRead: false } }),
      async () => ({ reads: { readScout: async () => null } }),
    ];
    for (const change of cases) {
      const ready = await setup();
      await ready.keep(receiver());
      ready.words.push("one");
      const { reads, now = NOW } = await change(ready);
      const network = receiver();
      await expect(
        sendEventCalls(ready.db, readsOf(ready.words, reads), now, network),
      ).resolves.toEqual({ events: 0, outcomes: { dropped: 1 } });
      expect(network.sent).toEqual([]);
      expect(ready.held()).toEqual([]);
    }
  });

  it("doesn't let one read that breaks stop the others", async () => {
    const { keep, db, words } = await setup();
    const network = receiver();
    await keep(network);
    await keep(network, subscription({ arguments: { project: "broken" } }));
    words.push("one");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const reads = readsOf(words)();
    await expect(
      sendEventCalls(
        db,
        () => ({
          ...reads,
          readScout: (query) => {
            if (query.projectId === "broken") {
              throw new Error("no");
            }
            return reads.readScout(query);
          },
        }),
        NOW,
        network,
      ),
    ).resolves.toEqual({ events: 1, outcomes: { failed: 1, sent: 1 } });
    vi.restoreAllMocks();
  });
});

function expectSigned({ headers, body }: Sent) {
  const signed = `${headers.get("webhook-id")}.${headers.get("webhook-timestamp")}.${body}`;
  expect(headers.get("webhook-signature")).toBe(
    `v1,${createHmac("sha256", SECRET_BYTES).update(signed).digest("base64")}`,
  );
}
