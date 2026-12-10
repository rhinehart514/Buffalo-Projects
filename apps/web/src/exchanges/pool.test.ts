import { describe, expect, it } from "vitest";

import { pooledAskId, shownAskers } from "./pool";
import {
  answerPooledAsks,
  joinPool,
  leavePools,
  listPooledAsks,
} from "./poolStore";
import { applyMove } from "./core";
import { createExchange, listExchanges } from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const T0 = new Date("2026-11-10T15:00:00.000Z");
const day = (n: number) => new Date(T0.getTime() + n * 86_400_000);

const ask = (jobId: string, title: string) => ({
  kind: "question" as const,
  subject: `Is ${title} still open?`,
  with: {
    kind: "organization" as const,
    name: "Moog",
    organizationSlug: "moog",
  },
  about: { jobId },
  sent: true,
});

describe("the pool's rules", () => {
  it("shows a count only from five people up", () => {
    expect(shownAskers(4)).toBeNull();
    expect(shownAskers(5)).toBe(5);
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

    await answerPooledAsks([pool?.id ?? ""], "Still hiring.", {
      db,
      now: day(3),
    });
    expect((await listPooledAsks(db))[0]?.answer).toEqual({
      note: "Still hiring.",
      at: day(3).toISOString(),
    });
    for (const uid of ["u1", "u2"]) {
      expect((await listExchanges(uid, db))[0]?.moves.at(-1)).toMatchObject({
        by: "them",
        via: "link",
        did: "answered",
        note: "Still hiring.",
      });
    }
    // A second answer changes nothing.
    await answerPooledAsks([pool?.id ?? ""], "Filled.", { db, now: day(4) });
    expect((await listPooledAsks(db))[0]?.answer?.note).toBe("Still hiring.");
  });

  it("lists one Organization's questions alone", async () => {
    const { db } = createFirestoreFixture();
    const mine = await createExchange("u1", ask("j1", "Welder"), {
      db,
      now: T0,
    });
    await joinPool("u1", mine, { db, now: T0 });
    const other = await createExchange(
      "u2",
      {
        ...ask("j2", "Cook"),
        with: {
          kind: "organization",
          name: "Kaleida",
          organizationSlug: "kaleida",
        },
      },
      { db, now: T0 },
    );
    await joinPool("u2", other, { db, now: T0 });
    expect(await listPooledAsks(db)).toHaveLength(2);
    expect(
      (await listPooledAsks(db, "moog")).map((item) => item.organizationSlug),
    ).toEqual(["moog"]);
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
    await db
      .collection("builders")
      .doc("u1")
      .collection("exchanges")
      .doc(first.id)
      .set(applyMove(first, { did: "withdrawn" }, "owner", day(1)));
    await answerPooledAsks([pooledAskId("moog", "j1")], "Filled.", {
      db,
      now: day(3),
    });
    expect((await listExchanges("u2", db))[0]?.moves.at(-1)?.did).toBe(
      "answered",
    );
    expect((await listExchanges("u1", db))[0]?.moves.at(-1)?.did).toBe(
      "withdrawn",
    );
  });

  it("doesn't pool a question to a person, and skips a question that isn't there", async () => {
    const { db } = createFirestoreFixture();
    const personal = await createExchange(
      "u1",
      {
        kind: "question",
        subject: "Would you use this?",
        with: { kind: "person", name: "Dana" },
        sent: true,
      },
      { db, now: T0 },
    );
    expect(await joinPool("u1", personal, { db, now: T0 })).toBe(false);
    await expect(
      answerPooledAsks(["nothing-here"], "Filled.", { db, now: T0 }),
    ).resolves.toBeUndefined();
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
});
