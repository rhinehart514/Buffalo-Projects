import { describe, expect, it } from "vitest";

import {
  expressInterestInputSchema,
  parseTargetKey,
  type ExpressInterestInput,
} from "./contracts";
import {
  expressInterest,
  interestsFor,
  listInterests,
  renewInterest,
  summarizeInterest,
  withdrawInterest,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const now = new Date("2026-11-15T12:00:00.000Z");
const later = (days: number) => new Date(now.getTime() + days * 86_400_000);

function input(
  kind: "organization" | "job" | "event",
  id: string,
  extra: Partial<ExpressInterestInput> = {},
): ExpressInterestInput {
  return {
    target: { kind, id, organizationId: "org-moog" },
    level: kind === "organization" ? "follow" : "interested",
    shared: false,
    note: "",
    label: `${kind} ${id}`,
    href: `/${kind}s/${id}`,
    ...extra,
  };
}

const names = async (uid: string) => ({ ana: "Ana", ben: "Ben" })[uid] ?? "";

describe("interest", () => {
  it("keeps one document per person per target and expires in 90 days", async () => {
    const { db } = createFirestoreFixture();
    const first = await expressInterest("ana", input("job", "j1"), {
      db,
      now,
    });
    expect(first.expiresAt).toBe(later(90).toISOString());
    await expressInterest(
      "ana",
      input("job", "j1", { level: "notify", note: "Open to nights" }),
      { db, now: later(10) },
    );
    const mine = await listInterests("ana", { db, now: later(10) });
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({
      level: "notify",
      createdAt: now.toISOString(),
      expiresAt: later(100).toISOString(),
    });
  });

  it("only lets organizations be followed and roles and events be asked about", () => {
    expect(
      expressInterestInputSchema.safeParse(
        input("organization", "org-moog", { level: "interested" }),
      ).success,
    ).toBe(false);
    expect(
      expressInterestInputSchema.safeParse(
        input("job", "j1", { level: "follow" }),
      ).success,
    ).toBe(false);
    expect(
      expressInterestInputSchema.safeParse(input("event", "e1")).success,
    ).toBe(true);
  });

  it("refuses notes over 280 characters and off-site links", () => {
    expect(
      expressInterestInputSchema.safeParse(
        input("job", "j1", { note: "x".repeat(281) }),
      ).success,
    ).toBe(false);
    expect(
      expressInterestInputSchema.safeParse(
        input("job", "j1", { href: "https://evil.example" }),
      ).success,
    ).toBe(false);
    expect(
      expressInterestInputSchema.safeParse(
        input("job", "j1", { href: "//evil.example" }),
      ).success,
    ).toBe(false);
  });

  it("withdraws and renews", async () => {
    const { db } = createFirestoreFixture();
    await expressInterest("ana", input("event", "e1"), { db, now });
    const renewed = await renewInterest(
      "ana",
      { kind: "event", id: "e1" },
      { db, now: later(60) },
    );
    expect(renewed?.expiresAt).toBe(later(150).toISOString());
    await withdrawInterest("ana", { kind: "event", id: "e1" }, { db });
    expect(await listInterests("ana", { db, now })).toEqual([]);
    expect(
      await renewInterest("ana", { kind: "event", id: "e1" }, { db, now }),
    ).toBeNull();
  });

  it("does not renew or list an expired interest", async () => {
    const { db } = createFirestoreFixture();
    await expressInterest("ana", input("job", "j1"), { db, now });
    const after = later(91);
    expect(await listInterests("ana", { db, now: after })).toEqual([]);
    expect(
      await interestsFor("ana", [{ kind: "job", id: "j1" }], {
        db,
        now: after,
      }),
    ).toEqual({});
    expect(
      await renewInterest("ana", { kind: "job", id: "j1" }, { db, now: after }),
    ).toBeNull();
  });

  it("reads a person's state by target key", async () => {
    const { db } = createFirestoreFixture();
    await expressInterest("ana", input("job", "j1"), { db, now });
    const found = await interestsFor(
      "ana",
      [
        { kind: "job", id: "j1" },
        { kind: "event", id: "e1" },
      ],
      { db, now },
    );
    expect(Object.keys(found)).toEqual(["job:j1"]);
    expect(parseTargetKey("job:j1")).toEqual({ kind: "job", id: "j1" });
    expect(parseTargetKey("nope")).toBeNull();
  });

  it("summarizes counts per level and names only people who shared", async () => {
    const { db } = createFirestoreFixture();
    await expressInterest("ana", input("organization", "org-moog"), {
      db,
      now,
    });
    await expressInterest("ben", input("organization", "org-moog"), {
      db,
      now,
    });
    await expressInterest(
      "ana",
      input("job", "j1", { shared: true, note: "Welder, 6 years" }),
      { db, now },
    );
    await expressInterest("ben", input("job", "j1", { level: "notify" }), {
      db,
      now,
    });
    await expressInterest("cat", input("job", "j1"), {
      db,
      now: later(-100),
    });
    await expressInterest(
      "ben",
      {
        ...input("job", "other"),
        target: { kind: "job", id: "other", organizationId: "org-other" },
      },
      { db, now },
    );
    const summary = await summarizeInterest("org-moog", names, { db, now });
    expect(summary).toEqual({
      followers: 2,
      perTarget: {
        "job:j1": {
          notify: 1,
          interested: 1,
          named: [{ name: "Ana", note: "Welder, 6 years" }],
        },
      },
    });
  });

  it("never names a person who stopped sharing", async () => {
    const { db } = createFirestoreFixture();
    await expressInterest("ana", input("event", "e1", { shared: true }), {
      db,
      now,
    });
    await expressInterest(
      "ana",
      input("event", "e1", { shared: false, note: "private thought" }),
      { db, now },
    );
    const summary = await summarizeInterest("org-moog", names, { db, now });
    expect(summary.perTarget["event:e1"]).toEqual({
      notify: 0,
      interested: 1,
      named: [],
    });
  });
});
