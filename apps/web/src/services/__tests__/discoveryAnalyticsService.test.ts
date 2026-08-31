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

import { recordDiscoveryMcpToolCall } from "../discoveryAnalyticsService";

describe("discoveryAnalyticsService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAdd.mockResolvedValue({ id: "event-1" });
  });

  it("persists only an authenticated MCP call receipt", async () => {
    await expect(
      recordDiscoveryMcpToolCall("org-1", "search_builders"),
    ).resolves.toBeUndefined();

    expect(mockAdd).toHaveBeenCalledWith({
      event: "discovery_mcp_tool_called",
      orgId: "org-1",
      tool: "search_builders",
      createdAt: "SERVER_TIMESTAMP",
    });
  });

  it("swallows database errors and logs a safe Error message", async () => {
    mockAdd.mockRejectedValueOnce(new Error("temporary firestore outage"));

    await expect(
      recordDiscoveryMcpToolCall("org-1", "get_project"),
    ).resolves.toBeUndefined();
    expect(mockWarn).toHaveBeenCalledWith(
      "Failed to record Organization Discovery MCP call",
      {
        orgId: "org-1",
        tool: "get_project",
        error: "temporary firestore outage",
      },
    );
  });

  it("normalizes non-Error provider failures without blocking the caller", async () => {
    mockAdd.mockRejectedValueOnce("quota exceeded");

    await expect(
      recordDiscoveryMcpToolCall("org-1", "get_builder"),
    ).resolves.toBeUndefined();
    expect(mockWarn).toHaveBeenCalledWith(
      "Failed to record Organization Discovery MCP call",
      { orgId: "org-1", tool: "get_builder", error: "quota exceeded" },
    );
  });
});
