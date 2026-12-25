import { describe, expect, it } from "vitest";

import { ExchangeRuleError, openExchange } from "./core";
import { aboutRole } from "./roleQuestion";
import {
  clearAttention,
  createExchange,
  createLink,
  exchangeForLink,
  ExchangeNotFound,
  linkMove,
  listExchanges,
  otherSideMove,
  peopleNeedingAttention,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const T0 = new Date("2026-11-10T15:00:00.000Z");
const days = (count: number) =>
  new Date(T0.getTime() + count * 24 * 60 * 60 * 1000);

const question = aboutRole("question", {
  jobId: "job:nurse",
  title: "Night nurse",
  employer: "Kaleida Health",
  organizationSlug: "kaleida-health",
});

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
    await createExchange("u1", question, { db, now: T0 });
    expect(await listExchanges("u1", db)).toMatchObject([
      { subject: "Is Night nurse still open?", about: { jobId: "job:nurse" } },
    ]);
    expect(await listExchanges("u2", db)).toEqual([]);
  });

  it("keeps an employer's answer, and marks its owner as having news until told", async () => {
    const { db } = createFirestoreFixture();
    const { id } = await createExchange("u1", question, { db, now: T0 });
    expect(await peopleNeedingAttention(db)).toEqual([]);

    await otherSideMove(
      "u1",
      id,
      { did: "answered", note: "Yes, two shifts open." },
      { db, now: days(2) },
    );
    expect((await listExchanges("u1", db))[0]?.moves).toMatchObject([
      { did: "sent", by: "you" },
      { did: "answered", by: "them", note: "Yes, two shifts open." },
    ]);
    expect(await peopleNeedingAttention(db)).toEqual(["u1"]);

    await clearAttention("u1", db);
    expect(await peopleNeedingAttention(db)).toEqual([]);
  });

  it("takes one answer to a question, never a second over it", async () => {
    const { db } = createFirestoreFixture();
    const { id } = await createExchange("u1", question, { db, now: T0 });
    const options = { db, now: days(1) };
    await otherSideMove("u1", id, { did: "declined" }, options);
    await expect(
      otherSideMove("u1", id, { did: "answered", note: "Yes" }, options),
    ).rejects.toBeInstanceOf(ExchangeRuleError);
    expect((await listExchanges("u1", db))[0]?.moves.at(-1)?.did).toBe(
      "declined",
    );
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

  it("says so when the exchange doesn't exist", async () => {
    const { db } = createFirestoreFixture();
    await expect(createLink("u1", "missing", { db })).rejects.toBeInstanceOf(
      ExchangeNotFound,
    );
  });
});

describe("a project shared the old way", () => {
  it("stays stored and its link still resolves, but it is left out of the list", async () => {
    const { db } = createFirestoreFixture();
    const stored = {
      ...openExchange(
        {
          kind: "question",
          subject: "puckapi",
          with: { kind: "person", name: "Tasha Okafor" },
          sent: true,
        },
        "s1",
        T0,
      ),
      kind: "share" as const,
    };
    await db
      .collection("builders")
      .doc("u1")
      .collection("exchanges")
      .doc("s1")
      .set(stored);
    const token = await createLink("u1", "s1", { db, now: T0 });
    expect(await listExchanges("u1", db)).toEqual([]);
    expect(
      (await exchangeForLink(token, { db, now: days(1) }))?.exchange.kind,
    ).toBe("share");
    await expect(
      linkMove(token, { did: "answered" }, { db, now: days(1) }),
    ).rejects.toBeInstanceOf(ExchangeRuleError);
    expect(await peopleNeedingAttention(db)).toEqual([]);
  });
});
