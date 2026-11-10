import { describe, expect, it } from "vitest";

import {
  employerReadView,
  pickQuestions,
  pooledAskId,
  replyAsMove,
  shownAskers,
  type PooledAsk,
} from "./pool";
import {
  answerEmployerRead,
  createEmployerRead,
  employerRead,
  joinPool,
  leavePools,
  listPooledAsks,
} from "./poolStore";
import { createExchange, listExchanges, ownerMove } from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const T0 = new Date("2026-11-10T15:00:00.000Z");
const day = (n: number) => new Date(T0.getTime() + n * 86_400_000);

const ask = (jobId: string, title: string) => ({
  kind: "ask" as const,
  subject: `Is ${title} still open?`,
  with: {
    kind: "organization" as const,
    name: "Moog",
    organizationSlug: "moog",
  },
  about: { jobId },
  sent: true,
});

function pooled(over: Partial<PooledAsk>): PooledAsk {
  return {
    id: "moog__j",
    organizationSlug: "moog",
    organizationName: "Moog",
    jobId: "j",
    subject: "Is X still open?",
    askers: [{ uid: "u1", exchangeId: "e1" }],
    askerIds: ["u1"],
    firstAskedAt: T0.toISOString(),
    lastAskedAt: T0.toISOString(),
    answer: null,
    ...over,
  };
}

describe("the pool's rules", () => {
  it("asks about what most people wait on, then what has waited longest, and never more than eight", () => {
    const many = Array.from({ length: 11 }, (_, index) =>
      pooled({
        id: `a${index}`,
        firstAskedAt: day(index).toISOString(),
        askers: Array.from({ length: index === 9 ? 3 : 1 }, (_, n) => ({
          uid: `u${n}`,
          exchangeId: `e${n}`,
        })),
        askerIds: Array.from(
          { length: index === 9 ? 3 : 1 },
          (_, n) => `u${n}`,
        ),
      }),
    );
    const picked = pickQuestions([
      ...many,
      pooled({ id: "done", answer: { did: "answered", at: T0.toISOString() } }),
    ]);
    expect(picked).toHaveLength(8);
    expect(picked.map((item) => item.id).slice(0, 3)).toEqual([
      "a9",
      "a0",
      "a1",
    ]);
    expect(picked.some((item) => item.id === "done")).toBe(false);
  });

  it("shows a count only from five people up", () => {
    expect(shownAskers(4)).toBeNull();
    expect(shownAskers(5)).toBe(5);
    expect(employerReadView("Moog", [pooled({})]).questions[0]).toMatchObject({
      askers: null,
      answered: null,
    });
  });

  it("turns each reply into the employer's move, in plain words", () => {
    expect(replyAsMove({ askId: "a", reply: "open" })).toEqual({
      did: "answered",
      note: "Still open.",
    });
    expect(
      replyAsMove({ askId: "a", reply: "filled", note: "Hired last week" }),
    ).toEqual({ did: "answered", note: "Filled or closed. Hired last week" });
    expect(replyAsMove({ askId: "a", reply: "cant-say" }).did).toBe("declined");
  });

  it("makes one safe id per job", () => {
    expect(pooledAskId("moog", "moog/R-123 a")).toBe("moog__moog-R-123-a");
  });
});

describe("pooling and answering", () => {
  it("pools two people's asks about one job, and gives both the employer's answer once", async () => {
    const { db } = createFirestoreFixture();
    const first = await createExchange("u1", ask("j1", "Controls Engineer"), {
      db,
      now: T0,
    });
    const second = await createExchange("u2", ask("j1", "Controls Engineer"), {
      db,
      now: day(1),
    });
    expect(await joinPool("u1", first, { db, now: T0 })).toBe(true);
    await joinPool("u2", second, { db, now: day(1) });
    await joinPool("u2", second, { db, now: day(1) });
    const [pool] = await listPooledAsks(db);
    expect(pool?.askers).toHaveLength(2);

    const read = await createEmployerRead("moog", { db, now: day(2) });
    expect(read?.questions).toBe(1);
    const token = read?.token ?? "";
    const answered = await answerEmployerRead(
      token,
      { askId: pool?.id ?? "", reply: "open", note: "Through December" },
      { db, now: day(3) },
    );
    expect(answered?.asks[0]?.answer).toMatchObject({
      did: "answered",
      note: "Still open. Through December",
    });
    for (const uid of ["u1", "u2"]) {
      expect((await listExchanges(uid, db))[0]?.moves.at(-1)).toMatchObject({
        by: "them",
        via: "link",
        did: "answered",
        note: "Still open. Through December",
      });
    }
    // A second answer changes nothing.
    await answerEmployerRead(
      token,
      { askId: pool?.id ?? "", reply: "filled" },
      { db, now: day(4) },
    );
    expect((await listPooledAsks(db))[0]?.answer?.note).toBe(
      "Still open. Through December",
    );
  });

  it("still answers everyone else when one person has withdrawn", async () => {
    const { db } = createFirestoreFixture();
    const first = await createExchange("u1", ask("j1", "Welder"), {
      db,
      now: T0,
    });
    const second = await createExchange("u2", ask("j1", "Welder"), {
      db,
      now: T0,
    });
    await joinPool("u1", first, { db, now: T0 });
    await joinPool("u2", second, { db, now: T0 });
    await ownerMove("u1", first.id, { did: "withdrawn" }, { db, now: day(1) });
    const read = await createEmployerRead("moog", { db, now: day(2) });
    await answerEmployerRead(
      read?.token ?? "",
      { askId: pooledAskId("moog", "j1"), reply: "filled" },
      { db, now: day(3) },
    );
    expect((await listExchanges("u2", db))[0]?.moves.at(-1)?.did).toBe(
      "answered",
    );
    expect((await listExchanges("u1", db))[0]?.moves.at(-1)?.did).toBe(
      "withdrawn",
    );
  });

  it("doesn't pool a question to a person, issues nothing with nothing to ask, and opens nothing for a bad link", async () => {
    const { db } = createFirestoreFixture();
    const personal = await createExchange(
      "u1",
      {
        kind: "ask",
        subject: "Would you use this?",
        with: { kind: "person", name: "Dana" },
        sent: true,
      },
      { db, now: T0 },
    );
    expect(await joinPool("u1", personal, { db, now: T0 })).toBe(false);
    expect(await createEmployerRead("moog", { db, now: T0 })).toBeNull();
    expect(await employerRead("x".repeat(24), { db, now: T0 })).toBeNull();
  });

  it("takes a deleted account out of every pool and leaves the others in", async () => {
    const { db } = createFirestoreFixture();
    const first = await createExchange("u1", ask("j1", "Welder"), {
      db,
      now: T0,
    });
    const second = await createExchange("u2", ask("j1", "Welder"), {
      db,
      now: T0,
    });
    await joinPool("u1", first, { db, now: T0 });
    await joinPool("u2", second, { db, now: T0 });
    expect(await leavePools("u1", db)).toBe(1);
    expect((await listPooledAsks(db))[0]).toMatchObject({
      askers: [{ uid: "u2", exchangeId: second.id }],
      askerIds: ["u2"],
    });
  });

  it("stops opening a read after thirty days", async () => {
    const { db } = createFirestoreFixture();
    const one = await createExchange("u1", ask("j1", "Welder"), {
      db,
      now: T0,
    });
    await joinPool("u1", one, { db, now: T0 });
    const read = await createEmployerRead("moog", { db, now: T0 });
    expect(
      await employerRead(read?.token ?? "", { db, now: day(29) }),
    ).not.toBeNull();
    expect(
      await employerRead(read?.token ?? "", { db, now: day(31) }),
    ).toBeNull();
  });
});
