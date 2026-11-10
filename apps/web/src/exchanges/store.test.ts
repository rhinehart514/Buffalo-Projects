import { describe, expect, it } from "vitest";

import { ExchangeRuleError } from "./core";
import {
  askThroughLink,
  createAskLink,
  createExchange,
  createLink,
  exchangeForLink,
  ExchangeNotFound,
  linkMove,
  listExchanges,
  markSeen,
  ownerForAskLink,
  ownerMove,
  readAskLink,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const T0 = new Date("2026-11-10T15:00:00.000Z");
const days = (count: number) =>
  new Date(T0.getTime() + count * 24 * 60 * 60 * 1000);

const agreement = {
  kind: "agreement" as const,
  subject: "Booking page for the shop",
  with: { kind: "person" as const, name: "Dana Reyes" },
  terms: { work: "A booking page.", amountCents: 150_000, payWithinDays: 30 },
  sent: true,
};

describe("the exchange store", () => {
  it("keeps one person's exchanges apart from another's", async () => {
    const { db } = createFirestoreFixture();
    await createExchange("u1", agreement, { db, now: T0 });
    expect(await listExchanges("u1", db)).toHaveLength(1);
    expect(await listExchanges("u2", db)).toEqual([]);
  });

  it("lets the other side sign through a link, and stores only the link's hash", async () => {
    const fixture = createFirestoreFixture();
    const { db } = fixture;
    const exchange = await createExchange("u1", agreement, { db, now: T0 });
    const token = await createLink("u1", exchange.id, { db, now: T0 });

    expect(JSON.stringify(fixture.created)).not.toContain(token);
    const signed = await linkMove(
      token,
      { did: "signed", note: "Dana Reyes" },
      { db, now: days(1) },
    );
    expect(signed?.exchange.moves.at(-1)).toMatchObject({
      did: "signed",
      by: "them",
      via: "link",
      note: "Dana Reyes",
    });
    expect((await listExchanges("u1", db))[0]?.moves).toHaveLength(2);
  });

  it("refuses a link move the rules don't allow, and leaves the exchange as it was", async () => {
    const { db } = createFirestoreFixture();
    const exchange = await createExchange("u1", agreement, { db, now: T0 });
    const token = await createLink("u1", exchange.id, { db, now: T0 });
    await expect(
      linkMove(token, { did: "paid" }, { db, now: days(1) }),
    ).rejects.toBeInstanceOf(ExchangeRuleError);
    expect((await listExchanges("u1", db))[0]?.moves).toHaveLength(1);
  });

  it("opens nothing for an unknown, malformed or expired link", async () => {
    const { db } = createFirestoreFixture();
    const exchange = await createExchange("u1", agreement, { db, now: T0 });
    const token = await createLink("u1", exchange.id, { db, now: T0 });
    expect(await exchangeForLink("short", { db, now: T0 })).toBeNull();
    expect(await exchangeForLink("a".repeat(24), { db, now: T0 })).toBeNull();
    expect(await exchangeForLink(token, { db, now: days(61) })).toBeNull();
    expect(await exchangeForLink(token, { db, now: days(59) })).not.toBeNull();
  });

  it("records the owner's moves and when they last looked", async () => {
    const { db } = createFirestoreFixture();
    const exchange = await createExchange("u1", agreement, { db, now: T0 });
    const token = await createLink("u1", exchange.id, { db, now: T0 });
    await linkMove(token, { did: "signed" }, { db, now: days(1) });
    const delivered = await ownerMove(
      "u1",
      exchange.id,
      { did: "delivered" },
      { db, now: days(5) },
    );
    expect(delivered.seenAt).toBe(days(5).toISOString());
    await markSeen("u1", exchange.id, { db, now: days(6) });
    expect((await listExchanges("u1", db))[0]?.seenAt).toBe(
      days(6).toISOString(),
    );
  });

  it("clears the news even when the owner looks in the same instant the other side moved", async () => {
    const { db } = createFirestoreFixture();
    const exchange = await createExchange("u1", agreement, { db, now: T0 });
    const token = await createLink("u1", exchange.id, { db, now: T0 });
    await linkMove(token, { did: "declined" }, { db, now: T0 });
    await markSeen("u1", exchange.id, { db, now: T0 });
    const [stored] = await listExchanges("u1", db);
    expect(Date.parse(stored?.seenAt ?? "")).toBeGreaterThan(T0.getTime());
  });

  it("says so when the exchange doesn't exist", async () => {
    const { db } = createFirestoreFixture();
    await expect(
      ownerMove("u1", "missing", { did: "sent" }, { db }),
    ).rejects.toBeInstanceOf(ExchangeNotFound);
    await expect(createLink("u1", "missing", { db })).rejects.toBeInstanceOf(
      ExchangeNotFound,
    );
    await expect(markSeen("u1", "missing", { db })).rejects.toBeInstanceOf(
      ExchangeNotFound,
    );
  });
});

describe("questions put to a person", () => {
  const question = { from: "Dana Reyes", question: "Are you free in January?" };

  it("lands as theirs to answer, and gives the asker a link to the answer", async () => {
    const { db } = createFirestoreFixture();
    const token = await createAskLink("u1", db);
    const asked = await askThroughLink(token, question, { db, now: T0 });
    if (asked === null || asked === "full") {
      throw new Error("expected a return link");
    }
    const [incoming] = await listExchanges("u1", db);
    expect(incoming).toMatchObject({
      kind: "answer",
      subject: "Are you free in January?",
      with: { name: "Dana Reyes" },
      seenAt: null,
    });
    await ownerMove(
      "u1",
      incoming?.id ?? "",
      { did: "answered", note: "From the 12th." },
      { db, now: days(1) },
    );
    const back = await exchangeForLink(asked.returnToken, { db, now: days(2) });
    expect(back?.exchange.moves.at(-1)).toMatchObject({
      by: "you",
      did: "answered",
      note: "From the 12th.",
    });
  });

  it("stops the old link working once a new one is made", async () => {
    const { db } = createFirestoreFixture();
    const old = await createAskLink("u1", db);
    const fresh = await createAskLink("u1", db);
    expect(await ownerForAskLink(old, db)).toBeNull();
    expect(await ownerForAskLink(fresh, db)).toBe("u1");
    expect(await readAskLink("u1", db)).toBe(fresh);
    expect(await askThroughLink(old, question, { db, now: T0 })).toBeNull();
  });

  it("refuses more once forty are waiting unanswered", async () => {
    const { db } = createFirestoreFixture();
    const token = await createAskLink("u1", db);
    for (let count = 0; count < 40; count += 1) {
      await askThroughLink(token, question, { db, now: T0 });
    }
    expect(await askThroughLink(token, question, { db, now: T0 })).toBe("full");
  });
});
