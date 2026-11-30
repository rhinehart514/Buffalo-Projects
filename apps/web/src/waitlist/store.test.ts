// @vitest-environment node
import { createHash } from "node:crypto";

import { afterEach, describe, expect, it, vi } from "vitest";

import type { WaitlistEntry } from "./contracts";
import {
  admitEntries,
  admitWithCode,
  claimAdmittedNotice,
  joinWaitlist,
  leaveWaitlist,
  leaveWaitlistById,
  listWaitlist,
  markWaitlistProject,
  readMyWaitlistEntry,
  readWaitlistEntryById,
  seedPriorEntries,
  undoAdmissions,
  updateMaking,
  waitingCount,
  waitlistCodes,
  waitlistEntryId,
  waitlistOpenedAt,
  waitlistStanding,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const OPENED = "2026-11-18T05:00:00.000Z";
const at = (iso: string) => new Date(iso);

function setup() {
  const { db } = createFirestoreFixture();
  const joined: WaitlistEntry[] = [];
  const admitted: WaitlistEntry[] = [];
  const notices = {
    onJoined: async (entry: WaitlistEntry) => {
      joined.push(entry);
    },
    onAdmitted: async (entry: WaitlistEntry) => {
      admitted.push(entry);
    },
  };
  const options = (now: string) => ({
    db,
    now: at(now),
    notices,
    openedAt: OPENED,
  });
  const join = (uid: string, email: string, now: string, createdAt = now) =>
    joinWaitlist({ uid, email, source: "film", createdAt }, options(now));
  return { db, joined, admitted, options, join };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("waitlist store", () => {
  it("joins once per address, lowercased, and tells the joined notice once", async () => {
    const { join, joined, options } = setup();
    const first = await join(
      "u1",
      "Maker@Example.com",
      "2026-11-19T00:00:00.000Z",
    );
    expect(first.joined).toBe(true);
    expect(first.entry).toMatchObject({
      id: waitlistEntryId("maker@example.com"),
      email: "maker@example.com",
      uid: "u1",
      source: "film",
      prior: null,
      joinedAt: "2026-11-19T00:00:00.000Z",
    });
    const again = await join(
      "u1",
      "maker@example.com",
      "2026-11-20T00:00:00.000Z",
    );
    expect(again.joined).toBe(false);
    expect(again.entry.joinedAt).toBe("2026-11-19T00:00:00.000Z");
    expect(joined).toHaveLength(1);
    const mine = await readMyWaitlistEntry(
      { uid: "u1", email: "maker@example.com" },
      options("2026-11-20T00:00:00.000Z"),
    );
    expect(mine?.place).toBe(1);
  });

  it("puts an account made before the waitlist opened at the front", async () => {
    const { join, options } = setup();
    await join("new", "new@example.com", "2026-11-19T00:00:00.000Z");
    const { entry } = await join(
      "old",
      "old@example.com",
      "2026-11-21T00:00:00.000Z",
      "2026-04-01T00:00:00.000Z",
    );
    expect(entry.prior).toEqual({
      kind: "account",
      since: "2026-04-01T00:00:00.000Z",
    });
    const read = (uid: string, email: string) =>
      readMyWaitlistEntry({ uid, email }, options("2026-11-21T00:00:00.000Z"));
    expect((await read("old", "old@example.com"))?.place).toBe(1);
    expect((await read("new", "new@example.com"))?.place).toBe(2);
  });

  it("recognises an early-access request from before the waitlist opened", async () => {
    const { db, join } = setup();
    const id = createHash("sha256")
      .update("lightcast:asker@example.com")
      .digest("hex");
    await db.collection("earlyAccessRequests").doc(id).set({
      email: "asker@example.com",
      createdAt: "2026-10-01T00:00:00.000Z",
    });
    const { entry } = await join(
      "u9",
      "asker@example.com",
      "2026-11-22T00:00:00.000Z",
    );
    expect(entry.prior).toEqual({
      kind: "early-access",
      since: "2026-10-01T00:00:00.000Z",
    });
  });

  it("saves what someone is making and refuses it before they join", async () => {
    const { join, options } = setup();
    const account = { uid: "u1", email: "maker@example.com" };
    const making = {
      makingLink: "https://example.com/",
      makingSentence: "A board game",
      startingFresh: false,
      organization: null,
    };
    await expect(
      updateMaking(account, making, options("2026-11-19T00:00:00.000Z")),
    ).rejects.toThrow("Join the waitlist first.");
    await join("u1", "maker@example.com", "2026-11-19T00:00:00.000Z");
    const saved = await updateMaking(
      account,
      making,
      options("2026-11-19T01:00:00.000Z"),
    );
    expect(saved).toMatchObject(making);
  });

  it("lets a person leave, clears what they said, and rejoins them at the end", async () => {
    const { join, options } = setup();
    const account = { uid: "u1", email: "maker@example.com" };
    await join("u1", "maker@example.com", "2026-11-19T00:00:00.000Z");
    await join("u2", "other@example.com", "2026-11-19T01:00:00.000Z");
    await updateMaking(
      account,
      {
        makingLink: null,
        makingSentence: "Films",
        startingFresh: false,
        organization: "A studio",
      },
      options("2026-11-19T02:00:00.000Z"),
    );
    expect(
      await leaveWaitlist(account, options("2026-11-19T03:00:00.000Z")),
    ).toBe(true);
    expect(
      await leaveWaitlist(account, options("2026-11-19T03:00:00.000Z")),
    ).toBe(false);
    const left = await readMyWaitlistEntry(
      account,
      options("2026-11-19T04:00:00.000Z"),
    );
    expect(left?.entry).toMatchObject({
      removedAt: "2026-11-19T03:00:00.000Z",
      makingSentence: null,
      organization: null,
    });
    expect(left?.place).toBeNull();
    expect(await waitingCount(options("2026-11-19T04:00:00.000Z"))).toBe(1);

    const back = await join(
      "u1",
      "maker@example.com",
      "2026-11-20T00:00:00.000Z",
    );
    expect(back.joined).toBe(true);
    expect(
      (await readMyWaitlistEntry(account, options("2026-11-20T00:00:00.000Z")))
        ?.place,
    ).toBe(2);
  });

  it("admits by hand, tells the admitted notice, and undoes back to the old place", async () => {
    const { join, options, admitted } = setup();
    const a = await join("u1", "a@example.com", "2026-11-19T00:00:00.000Z");
    const b = await join("u2", "b@example.com", "2026-11-19T01:00:00.000Z");
    const result = await admitEntries(
      [a.entry.id, a.entry.id, "f".repeat(64)],
      "owner@example.com",
      options("2026-11-20T00:00:00.000Z"),
    );
    expect(result).toEqual({
      changed: [a.entry.id],
      skipped: ["f".repeat(64)],
    });
    expect(admitted.map((entry) => entry.email)).toEqual(["a@example.com"]);
    expect(
      await waitlistStanding(
        "a@example.com",
        options("2026-11-20T00:00:00.000Z"),
      ),
    ).toEqual({ admitted: true, waiting: false, place: null });
    expect(
      await waitlistStanding(
        "b@example.com",
        options("2026-11-20T00:00:00.000Z"),
      ),
    ).toEqual({ admitted: false, waiting: true, place: 1 });
    const again = await admitEntries(
      [a.entry.id],
      "owner@example.com",
      options("2026-11-20T01:00:00.000Z"),
    );
    expect(again).toEqual({ changed: [], skipped: [a.entry.id] });
    expect(
      await leaveWaitlist(
        { uid: "u1", email: "a@example.com" },
        options("2026-11-20T01:00:00.000Z"),
      ).catch((error: Error) => error.message),
    ).toBe("You're already in, so there is no line to leave.");

    const undone = await undoAdmissions(
      [a.entry.id, b.entry.id],
      options("2026-11-21T00:00:00.000Z"),
    );
    expect(undone).toEqual({ changed: [a.entry.id], skipped: [b.entry.id] });
    expect(
      await waitlistStanding(
        "a@example.com",
        options("2026-11-21T00:00:00.000Z"),
      ),
    ).toEqual({ admitted: false, waiting: true, place: 1 });
  });

  it("reports no standing for an address that is not in line or not verified", async () => {
    const { options } = setup();
    const none = { admitted: false, waiting: false, place: null };
    expect(
      await waitlistStanding(null, options("2026-11-20T00:00:00.000Z")),
    ).toEqual(none);
    expect(
      await waitlistStanding(
        "nobody@example.com",
        options("2026-11-20T00:00:00.000Z"),
      ),
    ).toEqual(none);
  });

  it("marks the first project once, only while waiting, and never admits", async () => {
    const { join, options } = setup();
    await join("u1", "a@example.com", "2026-11-19T00:00:00.000Z");
    expect(
      await markWaitlistProject("u1", options("2026-11-19T05:00:00.000Z")),
    ).toBe(true);
    expect(
      await markWaitlistProject("u1", options("2026-11-19T06:00:00.000Z")),
    ).toBe(false);
    expect(
      await markWaitlistProject("nobody", options("2026-11-19T06:00:00.000Z")),
    ).toBe(false);
    const [entry] = await listWaitlist(options("2026-11-19T06:00:00.000Z"));
    expect(entry).toMatchObject({
      projectAt: "2026-11-19T05:00:00.000Z",
      admittedAt: null,
    });
  });

  it("never throws when marking a project fails", async () => {
    const { db } = createFirestoreFixture();
    vi.spyOn(db, "collection").mockImplementation(() => {
      throw new Error("down");
    });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await markWaitlistProject("u1", { db })).toBe(false);
  });

  it("seeds people who were here first, keeps anyone already in line, and links them on sign-in", async () => {
    const { join, options } = setup();
    await join("u2", "already@example.com", "2026-11-19T00:00:00.000Z");
    const written = await seedPriorEntries(
      [
        {
          email: "asker@example.com",
          uid: null,
          source: "early-access",
          prior: { kind: "early-access", since: "2026-10-01T00:00:00.000Z" },
        },
        {
          email: "already@example.com",
          uid: "u2",
          source: "existing-account",
          prior: { kind: "account", since: "2026-01-01T00:00:00.000Z" },
        },
      ],
      options("2026-11-19T02:00:00.000Z"),
    );
    expect(written).toEqual({ written: 1, kept: 1 });
    const mine = await readMyWaitlistEntry(
      { uid: "u7", email: "asker@example.com" },
      options("2026-11-19T03:00:00.000Z"),
    );
    expect(mine).toMatchObject({
      entry: { uid: "u7", source: "early-access" },
      place: 1,
    });
  });

  it("lets in with a room code: a newcomer, someone waiting, and someone already in", async () => {
    const { join, options, admitted } = setup();
    const code = (uid: string, email: string, now: string) =>
      admitWithCode(
        { uid, email, source: "direct", createdAt: now },
        "tuesday-1201",
        options(now),
      );

    const newcomer = await code(
      "u1",
      "New@Example.com",
      "2026-12-01T23:00:00.000Z",
    );
    expect(newcomer).toMatchObject({
      email: "new@example.com",
      uid: "u1",
      admittedAt: "2026-12-01T23:00:00.000Z",
      admittedBy: "code:tuesday-1201",
    });

    await join("u2", "wait@example.com", "2026-11-20T00:00:00.000Z");
    await updateMaking(
      { uid: "u2", email: "wait@example.com" },
      {
        makingLink: null,
        makingSentence: "A bakery app",
        startingFresh: false,
        organization: null,
      },
      options("2026-11-21T00:00:00.000Z"),
    );
    const waiting = await code(
      "u2",
      "wait@example.com",
      "2026-12-01T23:05:00.000Z",
    );
    expect(waiting).toMatchObject({
      joinedAt: "2026-11-20T00:00:00.000Z",
      makingSentence: "A bakery app",
      admittedBy: "code:tuesday-1201",
    });

    const again = await code(
      "u1",
      "new@example.com",
      "2026-12-02T00:00:00.000Z",
    );
    expect(again.admittedAt).toBe("2026-12-01T23:00:00.000Z");
    expect(
      await waitlistStanding(
        "wait@example.com",
        options("2026-12-02T00:00:00.000Z"),
      ),
    ).toEqual({ admitted: true, waiting: false, place: null });
    // A code says "you're in" on the screen; it sends no email.
    expect(admitted).toEqual([]);
  });

  it("reads room codes from PROFILES_BETA_CODES", () => {
    vi.stubEnv("PROFILES_BETA_CODES", " Tuesday-1201, ,demo ");
    expect(waitlistCodes()).toEqual(["tuesday-1201", "demo"]);
    vi.stubEnv("PROFILES_BETA_CODES", "");
    expect(waitlistCodes()).toEqual([]);
  });

  it("reads the opening time from WAITLIST_OPENED_AT when it is a time", () => {
    vi.stubEnv("WAITLIST_OPENED_AT", "2026-12-01T05:00:00Z");
    expect(waitlistOpenedAt()).toBe("2026-12-01T05:00:00.000Z");
    vi.stubEnv("WAITLIST_OPENED_AT", "soon");
    expect(waitlistOpenedAt()).toBe(OPENED);
  });

  it("leaves by entry id under the same rule, keeping the linked account", async () => {
    const { join, options } = setup();
    const { entry } = await join(
      "u1",
      "maker@example.com",
      "2026-11-19T00:00:00.000Z",
    );
    await updateMaking(
      { uid: "u1", email: "maker@example.com" },
      {
        makingLink: "https://example.com",
        makingSentence: null,
        startingFresh: false,
        organization: "A shop",
      },
      options("2026-11-19T01:00:00.000Z"),
    );
    expect(
      await leaveWaitlistById(entry.id, options("2026-11-19T02:00:00.000Z")),
    ).toBe("left");
    expect(
      await readWaitlistEntryById(
        entry.id,
        options("2026-11-19T03:00:00.000Z"),
      ),
    ).toMatchObject({
      uid: "u1",
      removedAt: "2026-11-19T02:00:00.000Z",
      makingLink: null,
      organization: null,
    });
    expect(
      await leaveWaitlistById(entry.id, options("2026-11-19T03:00:00.000Z")),
    ).toBe("not-in-line");
    expect(
      await leaveWaitlistById(
        "f".repeat(64),
        options("2026-11-19T03:00:00.000Z"),
      ),
    ).toBe("not-in-line");
  });

  it("does not let an admitted person leave by link", async () => {
    const { join, options } = setup();
    const { entry } = await join(
      "u1",
      "a@example.com",
      "2026-11-19T00:00:00.000Z",
    );
    await admitEntries(
      [entry.id],
      "owner@example.com",
      options("2026-11-20T00:00:00.000Z"),
    );
    expect(
      await leaveWaitlistById(entry.id, options("2026-11-20T01:00:00.000Z")),
    ).toBe("admitted");
    expect(
      (
        await readWaitlistEntryById(
          entry.id,
          options("2026-11-20T01:00:00.000Z"),
        )
      )?.removedAt,
    ).toBeNull();
  });

  it("claims the admitted notice once, and keeps the claim through undo and readmit", async () => {
    const { join, options } = setup();
    const { entry } = await join(
      "u1",
      "a@example.com",
      "2026-11-19T00:00:00.000Z",
    );
    expect(
      await claimAdmittedNotice(entry.id, options("2026-11-20T00:00:00.000Z")),
    ).toBe(true);
    expect(
      await claimAdmittedNotice(entry.id, options("2026-11-20T01:00:00.000Z")),
    ).toBe(false);
    await admitEntries(
      [entry.id],
      "owner@example.com",
      options("2026-11-21T00:00:00.000Z"),
    );
    await undoAdmissions([entry.id], options("2026-11-21T01:00:00.000Z"));
    expect(
      (
        await readWaitlistEntryById(
          entry.id,
          options("2026-11-21T02:00:00.000Z"),
        )
      )?.noticeAdmittedAt,
    ).toBe("2026-11-20T00:00:00.000Z");
    expect(
      await claimAdmittedNotice(
        "f".repeat(64),
        options("2026-11-21T02:00:00.000Z"),
      ),
    ).toBe(false);
  });
});
