// oxlint-disable anti-slop/no-module-mocking -- isolate Firestore delivery persistence and duplicate handling.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockCreate, mockUpdate, mockDoc } = vi.hoisted(() => ({
  mockCreate: vi.fn(async () => undefined),
  mockUpdate: vi.fn(async () => undefined),
  mockDoc: vi.fn(() => ({
    create: mockCreate,
    update: mockUpdate,
  })),
}));

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: () => "SERVER_TIMESTAMP",
  },
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: vi.fn(() => ({ doc: mockDoc })),
  },
}));

import { markProcessed, recordDelivery } from "../webhookDeliveryService";

describe("webhookDeliveryService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCreate.mockResolvedValue(undefined);
    mockUpdate.mockResolvedValue(undefined);
  });

  it("preserves a signed webhook body and records its provider identity", async () => {
    const body = {
      action: "push",
      repository: { full_name: "acme/project" },
      commits: [{ id: "sha-1", message: "ship" }],
    };

    await expect(
      recordDelivery({
        provider: "github",
        providerEventId: "evt-1",
        signatureValid: true,
        body,
      }),
    ).resolves.toEqual({ deliveryId: "github_evt-1", created: true });
    expect(mockDoc).toHaveBeenCalledWith("github_evt-1");
    expect(mockCreate).toHaveBeenCalledWith({
      provider: "github",
      providerEventId: "evt-1",
      receivedAt: "SERVER_TIMESTAMP",
      signatureValid: true,
      bodyInline: body,
    });
  });

  it("returns a duplicate result for either Firestore already-exists code", async () => {
    mockCreate.mockRejectedValueOnce(
      Object.assign(new Error("duplicate"), { code: 6 }),
    );
    await expect(
      recordDelivery({
        provider: "github",
        providerEventId: "evt-2",
        signatureValid: false,
        body: { action: "ping" },
      }),
    ).resolves.toEqual({ deliveryId: "github_evt-2", created: false });

    mockCreate.mockRejectedValueOnce(
      Object.assign(new Error("duplicate"), { code: "already-exists" }),
    );
    await expect(
      recordDelivery({
        provider: "github",
        providerEventId: "evt-3",
        signatureValid: false,
        body: null,
      }),
    ).resolves.toEqual({ deliveryId: "github_evt-3", created: false });
  });

  it("flags oversized payloads without silently changing the event identity", async () => {
    const body = { raw: "x".repeat(900_001) };

    await recordDelivery({
      provider: "github",
      providerEventId: "large-event",
      signatureValid: true,
      body,
    });

    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        providerEventId: "large-event",
        signatureValid: true,
        bodyInline: { _truncated: true, byteSize: expect.any(Number) },
      }),
    );
  });

  it("treats unserializable payloads as zero-sized and propagates non-duplicate failures", async () => {
    const circular: { self?: unknown } = {};
    circular.self = circular;
    await recordDelivery({
      provider: "github",
      providerEventId: "circular-event",
      signatureValid: false,
      body: circular,
    });
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ bodyInline: circular }),
    );

    mockCreate.mockRejectedValueOnce(
      Object.assign(new Error("firestore unavailable"), {
        code: "unavailable",
      }),
    );
    await expect(
      recordDelivery({
        provider: "github",
        providerEventId: "failed-event",
        signatureValid: true,
        body: {},
      }),
    ).rejects.toThrow("firestore unavailable");
  });

  it("marks successful processing and persists created work references", async () => {
    await expect(
      markProcessed({
        deliveryId: "github_evt-1",
        status: "ok",
        processError: "partial enrichment",
        createdWorkEntryIds: ["work-1"],
        createdMilestoneIds: ["milestone-1"],
      }),
    ).resolves.toBeUndefined();
    expect(mockUpdate).toHaveBeenCalledWith({
      processedAt: "SERVER_TIMESTAMP",
      processedStatus: "ok",
      processError: "partial enrichment",
      createdWorkEntryIds: ["work-1"],
      createdMilestoneIds: ["milestone-1"],
    });
  });

  it("omits empty optional processing fields and surfaces update failures", async () => {
    await markProcessed({
      deliveryId: "github_evt-2",
      status: "skipped",
      processError: "",
      createdWorkEntryIds: [],
      createdMilestoneIds: [],
    });
    expect(mockUpdate).toHaveBeenCalledWith({
      processedAt: "SERVER_TIMESTAMP",
      processedStatus: "skipped",
    });

    mockUpdate.mockRejectedValueOnce(new Error("delivery disappeared"));
    await expect(
      markProcessed({ deliveryId: "github_evt-3", status: "failed" }),
    ).rejects.toThrow("delivery disappeared");
  });
});
