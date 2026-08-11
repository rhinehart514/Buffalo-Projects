import { beforeEach, describe, expect, it, vi } from "vitest";

const { collectionSpy, setSpy, runTransactionSpy, setExisting } = vi.hoisted(
  () => {
    let existing = false;
    const ref = { id: "interest-ref" };
    const docSpy = vi.fn(() => ref);
    const collectionSpy = vi.fn(() => ({ doc: docSpy }));
    const getSpy = vi.fn(async () => ({ exists: existing }));
    const setSpy = vi.fn();
    const transaction = { get: getSpy, set: setSpy };
    const runTransactionSpy = vi.fn(
      async (callback: (value: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );
    return {
      collectionSpy,
      setSpy,
      runTransactionSpy,
      setExisting: (value: boolean) => {
        existing = value;
      },
    };
  },
);

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "SERVER_TIMESTAMP" },
  Timestamp: class Timestamp {},
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: collectionSpy,
    runTransaction: runTransactionSpy,
  },
}));

import {
  businessHiringBetaInterestId,
  submitBusinessHiringBetaInterest,
} from "../businessHiringBetaService";

const submission = {
  contactName: "Jacob Rhinehart",
  email: "jacob@example.com",
  businessName: "Buffalo Works",
  website: "https://example.com",
  roleTitle: "Operations lead",
  roleOutcome: "Build a dependable weekly customer delivery operation.",
  hiringTiming: "hiring_now" as const,
  communicationConsent: true as const,
};

describe("businessHiringBetaService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setExisting(false);
    vi.stubEnv(
      "COHORT_INTEREST_ID_SECRET",
      "test-business-beta-secret-at-least-32-chars",
    );
  });

  it("uses a stable opaque ID for a normalized work email", () => {
    const first = businessHiringBetaInterestId(" Jacob@Example.com ");
    const duplicate = businessHiringBetaInterestId("jacob@example.com");

    expect(first).toBe(duplicate);
    expect(first).toMatch(/^bh_[a-f0-9]{64}$/);
    expect(first).not.toContain("jacob");
  });

  it("stores a consented role request without granting org access", async () => {
    const result = await submitBusinessHiringBetaInterest(submission);

    expect(result).toMatchObject({ ok: true, isNew: true });
    expect(collectionSpy).toHaveBeenCalledWith("businessHiringBetaInterests");
    expect(setSpy).toHaveBeenCalledWith(
      expect.anything(),
      {
        ...submission,
        source: "jobs_hiring_beta",
        status: "active",
        communicationConsentAt: "SERVER_TIMESTAMP",
        createdAt: "SERVER_TIMESTAMP",
        updatedAt: "SERVER_TIMESTAMP",
      },
      { merge: true },
    );
    expect(setSpy.mock.calls[0]?.[1]).not.toHaveProperty("apiKeyHash");
    expect(setSpy.mock.calls[0]?.[1]).not.toHaveProperty("mcpEnabled");
  });

  it("updates a duplicate request without replacing createdAt", async () => {
    setExisting(true);

    const result = await submitBusinessHiringBetaInterest(submission);

    expect(result).toMatchObject({ ok: true, isNew: false });
    expect(setSpy.mock.calls[0]?.[1]).not.toHaveProperty("createdAt");
  });
});
