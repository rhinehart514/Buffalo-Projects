import { afterEach, describe, expect, it, vi } from "vitest";

import { sendNotices, setNoticeMuted } from "./store";
import { composeNotice } from "./notices";

import { applyMove, openExchange, receiveQuestion } from "@/exchanges/core";
import { executeResponse } from "@/exchanges/projectStore";
import {
  askThroughLink,
  createAskLink,
  createExchange,
  createLink,
  linkMove,
  markSeen,
  ownerMove,
  peopleNeedingAttention,
} from "@/exchanges/store";
import type { OutgoingEmail } from "@/services/mailer";
import { askFingerprint } from "@/projectAsks/core";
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
        incoming: [],
        sent: [],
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
      incoming: [],
      sent: [],
      exchanges: [answered],
      nowMs: day(2).getTime(),
      tableUrl: TABLE,
    });
    expect(one?.subject).toBe("Erie Pest answered: Yes.");
    expect(one?.text).toContain("Your table: https://buffaloprojects.com/app");
    const two = composeNotice({
      incoming: [],
      sent: [],
      exchanges: [
        answered,
        receiveQuestion(
          { from: "Priya", question: "Free in January?" },
          "q1",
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

    // A second question arrives while the first is still unread: new news.
    const askToken = await createAskLink("u1", db);
    await askThroughLink(
      askToken,
      { from: "Priya", question: "Free in January?" },
      { db, now: day(2) },
    );
    expect((await send(day(2)))[0]?.outcome).toBe("sent");
    expect(sent).toHaveLength(2);
  });

  it("doesn't mark the owner's own moves, and skips the muted and the addressless", async () => {
    const { db } = createFirestoreFixture();
    const { mailer, sent } = fakeMailer();
    const draft = await createExchange(
      "u1",
      { ...ask, sent: false },
      { db, now: T0 },
    );
    await ownerMove("u1", draft.id, { did: "sent" }, { db, now: day(1) });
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

  it("says nothing when the person already dealt with it before the run", async () => {
    const { db } = createFirestoreFixture();
    const { mailer, sent } = fakeMailer();
    const exchange = await createExchange("u1", ask, { db, now: T0 });
    const token = await createLink("u1", exchange.id, { db, now: T0 });
    await linkMove(token, { did: "declined" }, { db, now: day(1) });
    await markSeen("u1", exchange.id, { db, now: day(2) });
    expect(
      await sendNotices({
        mailer,
        tableUrl: TABLE,
        db,
        now: day(2),
        addressFor: () => Promise.resolve("jacob@example.com"),
      }),
    ).toEqual([{ uid: "u1", outcome: "nothing" }]);
    expect(sent).toEqual([]);
  });
});

describe("responses to a Project's ask", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("reach every owner once, and the responder once when they are answered", async () => {
    vi.stubEnv("PUBLIC_PROFILES_OPEN", "true");
    const fixture = createFirestoreFixture();
    const { db } = fixture;
    for (const uid of ["maya", "partner", "dan"]) {
      fixture.seed(`builders/${uid}`, { name: uid, privacy: "public" });
    }
    fixture.seed("builders/maya/projects/mural", {
      title: "Mural wall",
      privacy: "public",
      coOwnerIds: ["partner"],
    });
    const content = {
      kind: "need",
      title: "A second pair of hands",
      text: "Priming the east wall.",
      reach: null,
      expiresOn: "2026-12-20",
    };
    fixture.seed("projectAskPublications/ask-1", {
      id: "ask-1",
      ownerId: "maya",
      revision: 2,
      createdAt: T0.toISOString(),
      updatedAt: T0.toISOString(),
      project: { ownerId: "maya", projectId: "mural" },
      ...content,
      publication: "published",
      lifecycle: "open",
      resolution: null,
      sourceFingerprint: askFingerprint(content),
      approvedAt: T0.toISOString(),
    });
    const { mailer, sent } = fakeMailer();
    const run = (now: Date) =>
      sendNotices({
        mailer,
        tableUrl: TABLE,
        db,
        now,
        addressFor: (uid) => Promise.resolve(`${uid}@example.com`),
      });

    const response = await executeResponse(
      "dan",
      {
        action: "respond",
        askId: "ask-1",
        senderName: "Dan",
        message: "I can prime on Saturdays.",
        shareWithProjectOwner: true,
      },
      { db, now: day(1) },
    );
    const first = await run(day(1));
    expect(first.sort((a, b) => a.uid.localeCompare(b.uid))).toEqual([
      { uid: "maya", outcome: "sent" },
      { uid: "partner", outcome: "sent" },
    ]);
    expect(sent.map((email) => email.subject)).toEqual([
      "Dan responded to your ask, A second pair of hands.",
      "Dan responded to your ask, A second pair of hands.",
    ]);

    await executeResponse(
      "partner",
      { action: "reply", id: response.id, message: "Come Saturday." },
      { db, now: day(2) },
    );
    expect(await run(day(2))).toEqual([{ uid: "dan", outcome: "sent" }]);
    expect(sent.at(-1)?.subject).toBe(
      "The owner of A second pair of hands replied to your response.",
    );
  });
});
