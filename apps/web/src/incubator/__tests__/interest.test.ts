// @vitest-environment node
import {
  Timestamp,
  type DocumentData,
  type Firestore,
} from "firebase-admin/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  cohortInterestId,
  confirmCohortInterest,
  listCohortInterests,
  saveCohortInterestPlanning,
  submitCohortInterest,
  unsubscribeCohortInterest,
} from "../interest";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const firebase = vi.hoisted(() => ({
  db: undefined as Firestore | undefined,
  getUserByEmail: vi.fn(async () => ({ uid: "existing" })),
}));
vi.mock("@/services/firebaseAdmin", () => ({
  get adminDb() {
    return firebase.db;
  },
  adminAuth: { getUserByEmail: firebase.getUserByEmail },
}));

const EMAIL = "builder@example.com";
const ID = cohortInterestId(EMAIL);
const HOUR = 60 * 60 * 1000;
let store: ReturnType<typeof createFirestoreFixture>;

const pathOf = (id: string) => `cohortInterest/${id}`;
const stored = (id = ID) => store.values.get(pathOf(id));
const seed = (data: DocumentData, id = ID) => store.seed(pathOf(id), data);
const submit = (over = {}) =>
  submitCohortInterest({ email: EMAIL, communicationConsent: true, ...over });

/** A first submission, with the receipt only that browser is given. */
async function submitted(over = {}) {
  const result = await submit(over);
  if (!result.ok || !result.planningToken) {
    throw new Error("Expected a planning receipt");
  }
  return result.planningToken;
}

beforeEach(() => {
  store = createFirestoreFixture();
  firebase.db = store.db;
  firebase.getUserByEmail.mockClear();
});

describe("incubator interest", () => {
  it("files an address under one opaque id however it is typed", () => {
    expect(cohortInterestId(" Builder@Example.com ")).toBe(ID);
    expect(ID).toMatch(/^ci_[a-f0-9]{64}$/);
  });

  it("keeps a submitted address pending until its owner confirms", async () => {
    await expect(
      submit({
        email: " Builder@Example.com ",
        groups: ["startup", "business"],
        exploration: "  Building an agent debugger  ",
        accessNeeds: "  Step-free arrival instructions  ",
      }),
    ).resolves.toMatchObject({
      ok: true,
      email: EMAIL,
      shouldSendVerification: true,
    });

    expect(stored()).toMatchObject({
      email: EMAIL,
      groups: ["startup", "business"],
      exploration: "Building an agent debugger",
      accessNeeds: "Step-free arrival instructions",
      status: "pending",
      communicationConsentRequested: true,
      unsubscribedAt: null,
    });
    expect(stored()).not.toHaveProperty("communicationConsent");
    expect(stored()).not.toHaveProperty("ip");

    await expect(confirmCohortInterest(ID)).resolves.toBe(true);
    expect(stored()).toMatchObject({
      status: "active",
      communicationConsent: true,
    });
    expect(stored()).toHaveProperty("communicationConsentAt");
    expect(stored()).not.toHaveProperty("communicationConsentRequested");
    expect(firebase.getUserByEmail).toHaveBeenCalledWith(EMAIL);
  });

  it("resends to a pending address without rewriting its record", async () => {
    seed({
      status: "pending",
      email: EMAIL,
      exploration: "Mine",
      planningTokenHash: "original-receipt",
    });

    const result = await submit({ exploration: "overwritten by a stranger" });

    expect(result).toMatchObject({ ok: true, shouldSendVerification: true });
    expect(result).not.toHaveProperty("planningToken");
    expect(stored()).toMatchObject({
      exploration: "Mine",
      planningTokenHash: "original-receipt",
      verificationSendTimes: [expect.any(Number)],
    });
  });

  it.each([
    ["five minutes after the last one", [5 / 60], false],
    ["after three in a day", [25, 3, 2, 1], false],
    ["after one in a day", [25, 1], true],
  ])("sends another confirmation email %s: %s", async (_, hoursAgo, sends) => {
    const times = hoursAgo.map((hours) => Date.now() - hours * HOUR);
    seed({ status: "pending", verificationSendTimes: times });

    await expect(submit()).resolves.toMatchObject({
      ok: true,
      shouldSendVerification: sends,
    });
    if (!sends) {
      expect(stored()?.["verificationSendTimes"]).toEqual(times);
    }
  });

  it.each(["unsubscribed", "active"])(
    "leaves an %s record as it is when anyone submits its address",
    async (status) => {
      const before = { status, name: "Ana" };
      seed(before);

      await expect(
        submit({ name: "Attacker supplied name" }),
      ).resolves.toMatchObject({ ok: true, shouldSendVerification: false });
      expect(stored()).toEqual(before);
    },
  );

  it("saves planning once, and only with the receipt from signing up", async () => {
    const receipt = await submitted();
    await confirmCohortInterest(ID);
    const plan = (exploration: string, token: string) =>
      saveCohortInterestPlanning(
        { email: EMAIL, communicationConsent: true, exploration },
        token,
      );

    await expect(plan("Guess", "short")).resolves.toBe(false);
    await expect(plan("Guess", "a".repeat(43))).resolves.toBe(false);
    expect(stored()).not.toHaveProperty("exploration");

    await expect(plan("A research tool", receipt)).resolves.toBe(true);
    await expect(plan("A second attempt", receipt)).resolves.toBe(false);
    expect(stored()).toMatchObject({
      status: "active",
      exploration: "A research tool",
    });
  });

  it("confirms nothing for a missing or unsubscribed record", async () => {
    await expect(confirmCohortInterest("ci_missing")).resolves.toBe(false);

    seed({ status: "unsubscribed" });
    await expect(confirmCohortInterest(ID)).resolves.toBe(false);
    expect(stored()).toEqual({ status: "unsubscribed" });

    seed({ status: "active" });
    await expect(confirmCohortInterest(ID)).resolves.toBe(true);
    expect(stored()).toEqual({ status: "active" });
  });

  it("keeps only an opaque suppression record after removal", async () => {
    await submitted({
      name: "Ana",
      groups: ["startup"],
      exploration: "A research tool",
      accessNeeds: "Step-free arrival",
    });
    await confirmCohortInterest(ID);

    await expect(unsubscribeCohortInterest(ID)).resolves.toBe(true);
    expect(Object.keys(stored() ?? {}).sort()).toEqual([
      "createdAt",
      "source",
      "status",
      "unsubscribedAt",
      "updatedAt",
      "verificationSendTimes",
    ]);
    expect(stored()?.["status"]).toBe("unsubscribed");
  });

  it("removes nothing for an unknown interest", async () => {
    await expect(unsubscribeCohortInterest("ci_missing")).resolves.toBe(false);
    expect(store.values.size).toBe(0);
  });

  it("lists one status newest first, with where the next page starts", async () => {
    const day = (date: number) => new Date(Date.UTC(2026, 7, date, 12));
    const record = (status: string, createdAt: Date) => ({
      source: "open_cohorts_landing",
      status,
      email: EMAIL,
      communicationConsent: true,
      communicationConsentAt: day(22),
      createdAt: Timestamp.fromDate(createdAt),
      updatedAt: day(21),
      unsubscribedAt: null,
      migratedAt: { toDate: () => day(19) },
    });
    seed(record("active", day(18)), "ci_older");
    seed(record("active", day(20)), "ci_newer");
    seed(record("pending", day(21)), "ci_pending");

    const page = await listCohortInterests({ limit: 1, status: "active" });
    expect(page.interests).toEqual([
      expect.objectContaining({
        id: "ci_newer",
        createdAt: day(20),
        updatedAt: day(21),
        communicationConsentAt: day(22),
      }),
    ]);
    expect(page.nextCreatedAt).toEqual(day(20));
  });

  it("returns an empty page when no interest matches", async () => {
    await expect(listCohortInterests({ limit: 0 })).resolves.toEqual({
      interests: [],
      nextCreatedAt: null,
    });
  });

  it("stores nothing without explicit consent", async () => {
    // SAFETY: deliberately bypasses the literal-true input type to exercise runtime validation.
    const result = await submitCohortInterest({
      email: EMAIL,
      communicationConsent: false,
    } as never);

    expect(result).toEqual({ ok: false, reason: "invalid_submission" });
    expect(store.values.size).toBe(0);
  });
});
