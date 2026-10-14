import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  collectionSpy,
  setSpy,
  updateSpy,
  runTransactionSpy,
  setExisting,
  setListDocs,
  getPlanningTokenHash,
} = vi.hoisted(() => {
  let existing = false;
  type ExistingInterestData = {
    planningTokenHash?: string;
    status?: string;
    email?: string;
    communicationConsentRequested?: boolean;
    verificationSendTimes?: number[];
  };
  let existingData: ExistingInterestData | undefined;
  type FakeRef = { id: string };
  const ref = { id: "interest-ref", get: () => getSpy() };
  const docSpy = vi.fn(() => ref);
  const getSpy = vi.fn(async () => ({
    exists: existing,
    data: () => existingData,
  }));
  let savedPlanningTokenHash: string | undefined;
  const setSpy = vi.fn(
    (_ref: FakeRef, updates: { planningTokenHash?: string }) => {
      if (updates.planningTokenHash !== undefined) {
        savedPlanningTokenHash = updates.planningTokenHash;
      }
    },
  );
  const updateSpy = vi.fn(
    (_ref: FakeRef, updates: { planningTokenHash?: string }) => {
      if (updates.planningTokenHash === "DELETE_FIELD" && existingData) {
        existingData = { ...existingData, planningTokenHash: undefined };
      }
    },
  );
  type FakeDateValue = Date | { toDate: () => Date } | null | undefined;
  type InterestDocData = {
    communicationConsent?: boolean;
    communicationConsentAt?: FakeDateValue;
    createdAt?: FakeDateValue;
    email?: string;
    migratedAt?: FakeDateValue;
    source?: string;
    status?: string;
    updatedAt?: FakeDateValue;
    unsubscribedAt?: FakeDateValue;
  };
  type FakeDoc = { id: string; data: () => InterestDocData };
  let listDocs: FakeDoc[] = [];
  const query = {
    get: vi.fn(async () => ({ docs: listDocs })),
    limit: vi.fn(),
    orderBy: vi.fn(),
    startAfter: vi.fn(),
    where: vi.fn(),
  };
  query.limit.mockReturnValue(query);
  query.orderBy.mockReturnValue(query);
  query.startAfter.mockReturnValue(query);
  query.where.mockReturnValue(query);
  const collection = {
    doc: docSpy,
    limit: query.limit,
    orderBy: query.orderBy,
    startAfter: query.startAfter,
    where: query.where,
  };
  const collectionSpy = vi.fn(() => collection);
  const transaction = { get: getSpy, set: setSpy, update: updateSpy };
  const runTransaction = <T>(
    callback: (value: typeof transaction) => Promise<T>,
  ) => callback(transaction);
  const runTransactionSpy = vi.fn(runTransaction);
  return {
    collectionSpy,
    setSpy,
    updateSpy,
    runTransactionSpy,
    setExisting: (
      value: boolean,
      status?: string,
      data: ExistingInterestData = {},
    ) => {
      existing = value;
      existingData = status ? { ...data, status } : undefined;
    },
    getPlanningTokenHash: () => savedPlanningTokenHash,
    setListDocs: (docs: FakeDoc[]) => {
      listDocs = docs;
    },
  };
});

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: () => "SERVER_TIMESTAMP",
    delete: () => "DELETE_FIELD",
  },
  Timestamp: class Timestamp {
    constructor(private readonly seconds: number) {}

    toDate() {
      return new Date(this.seconds * 1000);
    }
  },
}));

const { getUserByEmailSpy } = vi.hoisted(() => ({
  getUserByEmailSpy: vi.fn(),
}));
vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: collectionSpy,
    runTransaction: runTransactionSpy,
  },
  adminAuth: { getUserByEmail: getUserByEmailSpy },
}));

import {
  cohortInterestId,
  confirmCohortInterest,
  listCohortInterests,
  readWeeklyRoomMembershipStatus,
  saveCohortInterestPlanning,
  submitCohortInterest,
  unsubscribeCohortInterest,
} from "../interest";
import { Timestamp } from "firebase-admin/firestore";

describe("incubator interest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUserByEmailSpy.mockResolvedValue({ uid: "existing" });
    setExisting(false);
    vi.stubEnv(
      "COHORT_INTEREST_ID_SECRET",
      "test-open-cohorts-secret-at-least-32-chars",
    );
  });

  it("stores cohort selections and removes them on unsubscribe", async () => {
    await submitCohortInterest({
      email: "builder@example.com",
      communicationConsent: true,
      groups: ["startup", "business"],
    });
    expect(setSpy).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ groups: ["startup", "business"] }),
      { merge: true },
    );
    setExisting(true, "active");
    await unsubscribeCohortInterest("ci_example");
    expect(updateSpy).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ groups: "DELETE_FIELD" }),
    );
  });

  it.each(["pending", "active", "unsubscribed"] as const)(
    "reads the current weekly membership status without broadening %s",
    async (status) => {
      setExisting(true, status);
      expect(await readWeeklyRoomMembershipStatus("builder@example.com")).toBe(
        status,
      );
    },
  );
  it("denies absent or malformed weekly membership", async () => {
    expect(
      await readWeeklyRoomMembershipStatus("builder@example.com"),
    ).toBeNull();
    setExisting(true, "unexpected");
    expect(
      await readWeeklyRoomMembershipStatus("builder@example.com"),
    ).toBeNull();
  });

  it("uses a stable opaque ID for normalized email", () => {
    const first = cohortInterestId(" Builder@Example.com ");
    const duplicate = cohortInterestId("builder@example.com");

    expect(first).toBe(duplicate);
    expect(first).toMatch(/^ci_[a-f0-9]{64}$/);
    expect(first).not.toContain("builder");
    expect(first).not.toContain("@");
  });

  it("keeps a submitted address pending until mailbox confirmation", async () => {
    const result = await submitCohortInterest({
      email: " Builder@Example.com ",
      communicationConsent: true,
      exploration: "  Building an agent debugger  ",
      accessNeeds: "  Step-free arrival instructions  ",
    });

    expect(result).toMatchObject({
      ok: true,
      email: "builder@example.com",
      isNew: true,
      resubscribed: false,
      verificationRequired: true,
      shouldSendVerification: true,
    });
    expect(collectionSpy).toHaveBeenCalledWith("cohortInterest");
    expect(setSpy).toHaveBeenCalledWith(
      expect.anything(),
      {
        email: "builder@example.com",
        exploration: "Building an agent debugger",
        accessNeeds: "Step-free arrival instructions",
        source: "open_cohorts_landing",
        status: "pending",
        communicationConsentRequested: true,
        communicationConsentRequestedAt: "SERVER_TIMESTAMP",
        communicationConsent: "DELETE_FIELD",
        communicationConsentAt: "DELETE_FIELD",
        planningTokenHash: expect.any(String),
        verificationSendTimes: [expect.any(Number)],
        createdAt: "SERVER_TIMESTAMP",
        updatedAt: "SERVER_TIMESTAMP",
        unsubscribedAt: null,
      },
      { merge: true },
    );
    expect(setSpy.mock.calls[0]?.[1]).not.toHaveProperty("ip");
  });

  it("resends to a pending address without rewriting its record", async () => {
    setExisting(true, "pending", { planningTokenHash: "original-receipt" });

    const result = await submitCohortInterest({
      email: "builder@example.com",
      communicationConsent: true,
      exploration: "overwritten by a stranger",
    });

    expect(result).toMatchObject({
      ok: true,
      isNew: false,
      resubscribed: false,
      verificationRequired: true,
      shouldSendVerification: true,
    });
    expect(result.ok && result.planningToken).toBeFalsy();
    expect(setSpy).not.toHaveBeenCalled();
    expect(updateSpy).toHaveBeenCalledWith(expect.anything(), {
      verificationSendTimes: [expect.any(Number)],
      updatedAt: "SERVER_TIMESTAMP",
    });
  });

  it("does not resend within ten minutes of the last confirmation email", async () => {
    setExisting(true, "pending", {
      verificationSendTimes: [Date.now() - 5 * 60 * 1000],
    });

    const result = await submitCohortInterest({
      email: "builder@example.com",
      communicationConsent: true,
    });

    expect(result).toMatchObject({ ok: true, shouldSendVerification: false });
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it("sends at most three confirmation emails per address per day", async () => {
    const hour = 60 * 60 * 1000;
    setExisting(true, "pending", {
      verificationSendTimes: [
        Date.now() - 25 * hour,
        Date.now() - 3 * hour,
        Date.now() - 2 * hour,
        Date.now() - hour,
      ],
    });

    const result = await submitCohortInterest({
      email: "builder@example.com",
      communicationConsent: true,
    });

    expect(result).toMatchObject({ ok: true, shouldSendVerification: false });
    expect(updateSpy).not.toHaveBeenCalled();

    setExisting(true, "pending", {
      verificationSendTimes: [Date.now() - 25 * hour, Date.now() - hour],
    });
    await expect(
      submitCohortInterest({
        email: "builder@example.com",
        communicationConsent: true,
      }),
    ).resolves.toMatchObject({ shouldSendVerification: true });
  });

  it("records the first confirmation send on a new record", async () => {
    await submitCohortInterest({
      email: "builder@example.com",
      communicationConsent: true,
    });
    expect(setSpy.mock.calls[0]?.[1]).toMatchObject({
      verificationSendTimes: [expect.any(Number)],
    });
    expect(setSpy.mock.calls[0]?.[1]).toHaveProperty("createdAt");
  });

  it("preserves the unsubscribe suppression record on public submit", async () => {
    setExisting(true, "unsubscribed");

    const result = await submitCohortInterest({
      email: "builder@example.com",
      communicationConsent: true,
    });

    expect(result).toMatchObject({
      ok: true,
      isNew: false,
      resubscribed: false,
      verificationRequired: false,
      shouldSendVerification: false,
    });
    expect(setSpy).not.toHaveBeenCalled();
  });

  it("does not let an unverified duplicate overwrite active interest", async () => {
    setExisting(true, "active");

    const result = await submitCohortInterest({
      email: "builder@example.com",
      communicationConsent: true,
      name: "Attacker supplied name",
    });

    expect(result).toMatchObject({
      ok: true,
      verificationRequired: false,
      shouldSendVerification: false,
    });
    expect(setSpy).not.toHaveBeenCalled();
  });

  it("activates a pending record only after mailbox confirmation", async () => {
    setExisting(true, "pending", {
      email: "builder@example.com",
      communicationConsentRequested: true,
    });

    await expect(confirmCohortInterest("ci_opaque")).resolves.toBe(true);
    expect(updateSpy).toHaveBeenCalledWith(expect.anything(), {
      status: "active",
      communicationConsent: true,
      communicationConsentAt: "SERVER_TIMESTAMP",
      communicationConsentRequested: "DELETE_FIELD",
      communicationConsentRequestedAt: "DELETE_FIELD",
      updatedAt: "SERVER_TIMESTAMP",
    });
    expect(getUserByEmailSpy).toHaveBeenCalledWith("builder@example.com");
  });

  it("saves planning after confirmation only with the one-time receipt", async () => {
    const submitted = await submitCohortInterest({
      email: "builder@example.com",
      communicationConsent: true,
    });
    if (!submitted.ok || !submitted.planningToken) {
      throw new Error("Expected a planning receipt");
    }
    const planningTokenHash = getPlanningTokenHash();
    if (!planningTokenHash) {
      throw new Error("Expected a hashed planning receipt");
    }
    setExisting(true, "active", { planningTokenHash });
    vi.clearAllMocks();

    await expect(
      saveCohortInterestPlanning(
        {
          email: "builder@example.com",
          communicationConsent: true,
          exploration: "A neighborhood research tool",
        },
        submitted.planningToken,
      ),
    ).resolves.toBe(true);
    expect(updateSpy).toHaveBeenCalledWith(expect.anything(), {
      exploration: "A neighborhood research tool",
      planningTokenHash: "DELETE_FIELD",
      updatedAt: "SERVER_TIMESTAMP",
    });

    await expect(
      saveCohortInterestPlanning(
        {
          email: "builder@example.com",
          communicationConsent: true,
          exploration: "A second attempt",
        },
        submitted.planningToken,
      ),
    ).resolves.toBe(false);
  });

  it("rejects short, malformed, and unknown planning receipts before updating", async () => {
    const input = {
      email: "builder@example.com",
      communicationConsent: true as const,
      exploration: "A neighborhood research tool",
    };

    await expect(saveCohortInterestPlanning(input, "short")).resolves.toBe(
      false,
    );
    setExisting(true, "active", { planningTokenHash: "not-the-receipt" });
    await expect(
      saveCohortInterestPlanning(input, "a".repeat(32)),
    ).resolves.toBe(false);
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it("does not confirm missing, unsubscribed, or malformed interest", async () => {
    setExisting(false);
    await expect(confirmCohortInterest("ci_missing")).resolves.toBe(false);

    setExisting(true, "unsubscribed");
    await expect(confirmCohortInterest("ci_unsubscribed")).resolves.toBe(false);

    setExisting(true, "active");
    await expect(confirmCohortInterest("ci_active")).resolves.toBe(true);
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it("deletes PII while retaining an opaque suppression row", async () => {
    setExisting(true, "active");

    await expect(unsubscribeCohortInterest("ci_opaque")).resolves.toBe(true);
    expect(updateSpy).toHaveBeenCalledWith(expect.anything(), {
      status: "unsubscribed",
      email: "DELETE_FIELD",
      groups: "DELETE_FIELD",
      exploration: "DELETE_FIELD",
      accessNeeds: "DELETE_FIELD",
      name: "DELETE_FIELD",
      experience: "DELETE_FIELD",
      participation: "DELETE_FIELD",
      availability: "DELETE_FIELD",
      communicationConsent: "DELETE_FIELD",
      communicationConsentAt: "DELETE_FIELD",
      communicationConsentRequested: "DELETE_FIELD",
      communicationConsentRequestedAt: "DELETE_FIELD",
      planningTokenHash: "DELETE_FIELD",
      unsubscribedAt: "SERVER_TIMESTAMP",
      updatedAt: "SERVER_TIMESTAMP",
    });
  });

  it("returns false when removing an unknown interest", async () => {
    setExisting(false);

    await expect(unsubscribeCohortInterest("ci_missing")).resolves.toBe(false);
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it("lists active interest with normalized dates and a continuation cursor", async () => {
    const createdAt = new Date("2026-08-20T12:00:00Z");
    const createdAtTimestamp = new Timestamp(
      Math.floor(createdAt.getTime() / 1000),
      0,
    );
    const updatedAt = new Date("2026-08-21T12:00:00Z");
    const consentAt = new Date("2026-08-21T13:00:00Z");
    setListDocs([
      {
        id: "ci_active",
        data: () => ({
          source: "open_cohorts_landing",
          status: "active",
          email: "builder@example.com",
          communicationConsent: true,
          communicationConsentAt: consentAt,
          createdAt: createdAtTimestamp,
          updatedAt,
          unsubscribedAt: null,
          migratedAt: { toDate: () => createdAt },
        }),
      },
    ]);

    const result = await listCohortInterests({
      limit: 1,
      status: "active",
      afterCreatedAt: new Date("2026-08-19T12:00:00Z"),
    });

    expect(result.interests).toHaveLength(1);
    expect(result.interests[0]).toMatchObject({
      id: "ci_active",
      status: "active",
      createdAt,
      updatedAt,
      communicationConsentAt: consentAt,
    });
    expect(result.nextCreatedAt).toEqual(createdAt);
  });

  it("returns an empty page when no interest matches", async () => {
    setListDocs([]);

    await expect(listCohortInterests({ limit: 0 })).resolves.toEqual({
      interests: [],
      nextCreatedAt: null,
    });
  });

  it("rejects missing explicit consent before touching Firestore", async () => {
    // SAFETY: deliberately bypasses the literal-true input type to exercise runtime validation.
    const result = await submitCohortInterest({
      email: "builder@example.com",
      communicationConsent: false,
    } as never);

    expect(result).toEqual({ ok: false, reason: "invalid_submission" });
    expect(runTransactionSpy).not.toHaveBeenCalled();
  });
});
