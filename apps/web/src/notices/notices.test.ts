import { describe, expect, it } from "vitest";

import { sendNotices, setNoticeMuted } from "./store";
import { composeNotice } from "./notices";

import { applyMove, openExchange } from "@/exchanges/core";
import {
  createExchange,
  createLink,
  linkMove,
  peopleNeedingAttention,
} from "@/exchanges/store";
import type { OutgoingEmail } from "@/services/mailer";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const T0 = new Date("2026-11-10T15:00:00.000Z");
const day = (n: number) => new Date(T0.getTime() + n * 86_400_000);
const TABLE = "https://buffaloprojects.com/app";

const ask = {
  kind: "question" as const,
  subject: "Would you try it on two routes?",
  with: { kind: "organization" as const, name: "Erie Pest" },
  sent: true,
};

function fakeMailer() {
  const sent: OutgoingEmail[] = [];
  return {
    sent,
    mailer: {
      send: (email: OutgoingEmail) => {
        sent.push(email);
        return Promise.resolve();
      },
    },
  };
}

describe("composeNotice", () => {
  it("says nothing when nothing is the person's to do", () => {
    expect(
      composeNotice({
        exchanges: [openExchange(ask, "a1", T0)],
        nowMs: day(1).getTime(),
        tableUrl: TABLE,
      }),
    ).toBeNull();
  });

  it("leads with the one thing, and counts when there are several", () => {
    const answered = applyMove(
      openExchange(ask, "a1", T0),
      { did: "answered", note: "Yes." },
      "link",
      day(1),
    );
    const one = composeNotice({
      exchanges: [answered],
      nowMs: day(2).getTime(),
      tableUrl: TABLE,
    });
    expect(one?.subject).toBe("Erie Pest answered: Yes.");
    expect(one?.text).toContain("Your table: https://buffaloprojects.com/app");
    const two = composeNotice({
      exchanges: [
        answered,
        applyMove(
          openExchange(
            { ...ask, with: { kind: "organization", name: "Lakeside Labs" } },
            "a2",
            T0,
          ),
          { did: "declined", note: "Not this year." },
          "link",
          day(1),
        ),
      ],
      nowMs: day(2).getTime(),
      tableUrl: TABLE,
    });
    expect(two?.subject).toBe("2 things happened with your projects");
    expect(two?.key).not.toBe(one?.key);
  });
});

describe("sendNotices", () => {
  it("tells a person once when the other side answers, and not again for the same news", async () => {
    const { db } = createFirestoreFixture();
    const { mailer, sent } = fakeMailer();
    const send = (now: Date) =>
      sendNotices({
        mailer,
        tableUrl: TABLE,
        db,
        now,
        addressFor: () => Promise.resolve("jacob@example.com"),
      });
    const exchange = await createExchange("u1", ask, { db, now: T0 });
    expect(await peopleNeedingAttention(db)).toEqual([]);
    const token = await createLink("u1", exchange.id, { db, now: T0 });
    await linkMove(
      token,
      { did: "answered", note: "Yes." },
      { db, now: day(1) },
    );
    expect(await peopleNeedingAttention(db)).toEqual(["u1"]);

    expect(await send(day(1))).toEqual([{ uid: "u1", outcome: "sent" }]);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      to: "jacob@example.com",
      subject: "Erie Pest answered: Yes.",
    });
    expect(await peopleNeedingAttention(db)).toEqual([]);

    // A second answer arrives later: new news.
    const second = await createExchange("u1", ask, { db, now: day(1) });
    const secondToken = await createLink("u1", second.id, { db, now: day(1) });
    await linkMove(
      secondToken,
      { did: "answered", note: "Also yes." },
      { db, now: day(2) },
    );
    expect((await send(day(2)))[0]?.outcome).toBe("sent");
    expect(sent).toHaveLength(2);
  });

  it("doesn't mark the owner's own asking, and skips the muted and the addressless", async () => {
    const { db } = createFirestoreFixture();
    const { mailer, sent } = fakeMailer();
    await createExchange("u1", ask, { db, now: T0 });
    expect(await peopleNeedingAttention(db)).toEqual([]);

    for (const uid of ["muted", "nobody"]) {
      const exchange = await createExchange(uid, ask, { db, now: T0 });
      const token = await createLink(uid, exchange.id, { db, now: T0 });
      await linkMove(
        token,
        { did: "answered", note: "Yes." },
        { db, now: day(1) },
      );
    }
    await setNoticeMuted("muted", true, db);
    const results = await sendNotices({
      mailer,
      tableUrl: TABLE,
      db,
      now: day(1),
      addressFor: () => Promise.resolve(null),
    });
    expect(results.sort((a, b) => a.uid.localeCompare(b.uid))).toEqual([
      { uid: "muted", outcome: "muted" },
      { uid: "nobody", outcome: "no address" },
    ]);
    expect(sent).toEqual([]);
  });
});
