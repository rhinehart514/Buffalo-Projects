// oxlint-disable anti-slop/no-module-mocking -- isolate best-effort Firestore logging and local failure reporting.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAdd, mockError } = vi.hoisted(() => ({
  mockAdd: vi.fn(async () => ({ id: "log-1" })),
  mockError: vi.fn(),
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
  logger: { error: mockError },
}));

import { systemLogger } from "../systemLogger";

async function flushLogWrite(): Promise<void> {
  await vi.waitFor(() => expect(mockAdd).toHaveBeenCalled());
}

describe("systemLogger", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAdd.mockResolvedValue({ id: "log-1" });
  });

  it("writes structured categories and redacts credential-like context fields", async () => {
    systemLogger.auth("warn", "Admin access denied", {
      uid: "builder-1",
      password: "should-not-persist",
      accessToken: "token-value",
      authorization: "Bearer secret",
      safe: "kept",
    });
    await flushLogWrite();

    expect(mockAdd).toHaveBeenCalledWith({
      category: "auth",
      level: "warn",
      message: "Admin access denied",
      context: {
        uid: "builder-1",
        password: "[redacted]",
        accessToken: "[redacted]",
        authorization: "[redacted]",
        safe: "kept",
      },
      createdAt: "SERVER_TIMESTAMP",
    });
  });

  it("routes cron, webhook, and error entries with their levels", async () => {
    systemLogger.cron("info", "refresh complete", { count: 3 });
    systemLogger.webhook("error", "delivery failed", { provider: "github" });
    systemLogger.error("unexpected failure", { requestId: "request-1" });
    await vi.waitFor(() => expect(mockAdd).toHaveBeenCalledTimes(3));

    expect(mockAdd.mock.calls.map(([entry]) => entry)).toEqual([
      expect.objectContaining({ category: "cron", level: "info" }),
      expect.objectContaining({ category: "webhook", level: "error" }),
      expect.objectContaining({ category: "error", level: "error" }),
    ]);
  });

  it("does not surface Firestore failures and reports malformed context failures locally", async () => {
    mockAdd.mockRejectedValueOnce(new Error("system log unavailable"));

    systemLogger.error("write failed", { circular: "value" });
    await vi.waitFor(() => expect(mockError).toHaveBeenCalled());

    expect(mockError).toHaveBeenCalledWith(
      "systemLogger.write.failed",
      expect.objectContaining({
        entry: expect.objectContaining({ message: "write failed" }),
        error: expect.any(Error),
      }),
    );
  });
});
