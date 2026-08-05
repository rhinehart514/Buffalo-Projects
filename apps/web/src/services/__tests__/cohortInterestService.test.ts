import { beforeEach, describe, expect, it, vi } from "vitest";

const { collectionSpy, setSpy, updateSpy, runTransactionSpy, setExisting } =
  vi.hoisted(() => {
    let existing = false;
    let existingStatus: string | undefined;
    const ref = { id: "interest-ref" };
    const docSpy = vi.fn(() => ref);
    const collectionSpy = vi.fn(() => ({ doc: docSpy }));
    const getSpy = vi.fn(async () => ({
      exists: existing,
      data: () => (existingStatus ? { status: existingStatus } : undefined),
    }));
    const setSpy = vi.fn();
    const updateSpy = vi.fn();
    const transaction = { get: getSpy, set: setSpy, update: updateSpy };
    const runTransactionSpy = vi.fn(
      async (callback: (value: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );
    return {
      collectionSpy,
      setSpy,
      updateSpy,
      runTransactionSpy,
      setExisting: (value: boolean, status?: string) => {
        existing = value;
        existingStatus = status;
      },
    };
  });

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: () => "SERVER_TIMESTAMP",
    delete: () => "DELETE_FIELD",
  },
  Timestamp: class Timestamp {},
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: collectionSpy,
    runTransaction: runTransactionSpy,
  },
}));

import {
  cohortInterestId,
  submitCohortInterest,
  unsubscribeCohortInterest,
} from "../cohortInterestService";

describe("cohortInterestService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setExisting(false);
    vi.stubEnv(
      "COHORT_INTEREST_ID_SECRET",
      "test-open-cohorts-secret-at-least-32-chars",
    );
  });

  it("uses a stable opaque ID for normalized email", () => {
    const first = cohortInterestId(" Builder@Example.com ");
    const duplicate = cohortInterestId("builder@example.com");

    expect(first).toBe(duplicate);
    expect(first).toMatch(/^ci_[a-f0-9]{64}$/);
    expect(first).not.toContain("builder");
    expect(first).not.toContain("@");
  });

  it("creates an active consented interest without persisting an IP", async () => {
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
    });
    expect(collectionSpy).toHaveBeenCalledWith("cohortInterest");
    expect(setSpy).toHaveBeenCalledWith(
      expect.anything(),
      {
        email: "builder@example.com",
        exploration: "Building an agent debugger",
        accessNeeds: "Step-free arrival instructions",
        source: "open_cohorts_landing",
        status: "active",
        communicationConsent: true,
        communicationConsentAt: "SERVER_TIMESTAMP",
        createdAt: "SERVER_TIMESTAMP",
        updatedAt: "SERVER_TIMESTAMP",
        unsubscribedAt: null,
      },
      { merge: true },
    );
    expect(setSpy.mock.calls[0]?.[1]).not.toHaveProperty("ip");
  });

  it("returns a duplicate result without replacing createdAt", async () => {
    setExisting(true, "active");

    const result = await submitCohortInterest({
      email: "builder@example.com",
      communicationConsent: true,
    });

    expect(result).toMatchObject({
      ok: true,
      isNew: false,
      resubscribed: false,
    });
    expect(setSpy.mock.calls[0]?.[1]).not.toHaveProperty("createdAt");
  });

  it("recognizes explicit re-consent after unsubscribe", async () => {
    setExisting(true, "unsubscribed");

    const result = await submitCohortInterest({
      email: "builder@example.com",
      communicationConsent: true,
    });

    expect(result).toMatchObject({
      ok: true,
      isNew: false,
      resubscribed: true,
    });
  });

  it("deletes PII while retaining an opaque suppression row", async () => {
    setExisting(true, "active");

    await expect(unsubscribeCohortInterest("ci_opaque")).resolves.toBe(true);
    expect(updateSpy).toHaveBeenCalledWith(expect.anything(), {
      status: "unsubscribed",
      email: "DELETE_FIELD",
      exploration: "DELETE_FIELD",
      accessNeeds: "DELETE_FIELD",
      name: "DELETE_FIELD",
      experience: "DELETE_FIELD",
      participation: "DELETE_FIELD",
      availability: "DELETE_FIELD",
      communicationConsent: "DELETE_FIELD",
      communicationConsentAt: "DELETE_FIELD",
      unsubscribedAt: "SERVER_TIMESTAMP",
      updatedAt: "SERVER_TIMESTAMP",
    });
  });

  it("rejects missing explicit consent before touching Firestore", async () => {
    const result = await submitCohortInterest({
      email: "builder@example.com",
      communicationConsent: false,
    } as never);

    expect(result).toEqual({ ok: false, reason: "invalid_submission" });
    expect(runTransactionSpy).not.toHaveBeenCalled();
  });
});
