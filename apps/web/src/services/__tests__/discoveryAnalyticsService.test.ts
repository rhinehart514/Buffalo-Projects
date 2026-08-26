// oxlint-disable anti-slop/no-module-mocking -- isolate analytics persistence and logger failure boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAdd, mockWarn } = vi.hoisted(() => ({
  mockAdd: vi.fn(async () => ({ id: "event-1" })),
  mockWarn: vi.fn(),
}));

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: () => "SERVER_TIMESTAMP",
  },
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: vi.fn(() => ({ add: mockAdd })),
  },
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    warn: mockWarn,
  },
}));

import { recordDiscoveryEvent } from "../discoveryAnalyticsService";

describe("discoveryAnalyticsService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAdd.mockResolvedValue({ id: "event-1" });
  });

  it("persists privacy-safe funnel fields with a server-owned timestamp", async () => {
    await expect(
      recordDiscoveryEvent("source_connected", {
        builderId: "builder-1",
        provider: "github",
        webhookRegistered: true,
      }),
    ).resolves.toBeUndefined();

    expect(mockAdd).toHaveBeenCalledWith({
      event: "source_connected",
      builderId: "builder-1",
      provider: "github",
      webhookRegistered: true,
      createdAt: "SERVER_TIMESTAMP",
    });
  });

  it("swallows database errors and logs a safe Error message", async () => {
    mockAdd.mockRejectedValueOnce(new Error("temporary firestore outage"));

    await expect(
      recordDiscoveryEvent("project_published", {
        builderId: "builder-1",
        projectId: "project-1",
        privacy: "public",
      }),
    ).resolves.toBeUndefined();
    expect(mockWarn).toHaveBeenCalledWith(
      "Failed to record discovery analytics event",
      { event: "project_published", error: "temporary firestore outage" },
    );
  });

  it("normalizes non-Error provider failures without blocking the caller", async () => {
    mockAdd.mockRejectedValueOnce("quota exceeded");

    await expect(
      recordDiscoveryEvent("work_logged", { builderId: "builder-1" }),
    ).resolves.toBeUndefined();
    expect(mockWarn).toHaveBeenCalledWith(
      "Failed to record discovery analytics event",
      { event: "work_logged", error: "quota exceeded" },
    );
  });
});
