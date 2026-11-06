import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { adminDb } from "@/services/firebaseAdmin";
import { createFirestoreFixture } from "@/test/firestoreFixture";
import { logger } from "@/utils/logger";
import { systemLogger } from "../systemLogger";

let fixture: ReturnType<typeof createFirestoreFixture>;

beforeEach(() => {
  fixture = createFirestoreFixture();
  Object.defineProperty(adminDb, "collection", {
    configurable: true,
    value: fixture.db.collection,
  });
});
afterEach(() => {
  Reflect.deleteProperty(adminDb, "collection");
  vi.restoreAllMocks();
});

describe("systemLogger", () => {
  it("persists structured auth logs with credentials redacted", async () => {
    systemLogger.auth("warn", "Admin access denied", {
      uid: "builder-1",
      password: "should-not-persist",
      accessToken: "token-value",
      authorization: "Bearer secret",
      cookie: "session-cookie",
      apiKey: "api-key",
      safe: "kept",
    });
    await vi.waitFor(() => expect(fixture.values.size).toBe(1));
    const logs = await fixture.db.collection("systemLogs").get();
    expect(logs.docs.map((doc) => doc.data())).toEqual([
      expect.objectContaining({
        category: "auth",
        level: "warn",
        message: "Admin access denied",
        context: {
          uid: "builder-1",
          password: "[redacted]",
          accessToken: "[redacted]",
          authorization: "[redacted]",
          cookie: "[redacted]",
          apiKey: "[redacted]",
          safe: "kept",
        },
      }),
    ]);
  });

  it("preserves categories and levels in the stored log entries", async () => {
    systemLogger.cron("info", "refresh complete", { count: 3 });
    systemLogger.webhook("error", "delivery failed", { provider: "github" });
    systemLogger.error("unexpected failure", { requestId: "request-1" });
    await vi.waitFor(() => expect(fixture.values.size).toBe(3));
    const logs = await fixture.db.collection("systemLogs").get();
    expect(logs.docs.map((doc) => doc.data())).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          category: "cron",
          level: "info",
          message: "refresh complete",
          context: { count: 3 },
        }),
        expect.objectContaining({
          category: "webhook",
          level: "error",
          message: "delivery failed",
          context: { provider: "github" },
        }),
        expect.objectContaining({
          category: "error",
          level: "error",
          message: "unexpected failure",
          context: { requestId: "request-1" },
        }),
      ]),
    );
  });

  it("reports storage failure locally without throwing into the caller", async () => {
    const error = vi.spyOn(logger, "error").mockImplementation(() => {});
    Object.defineProperty(adminDb, "collection", {
      configurable: true,
      value: () => {
        throw new Error("system log unavailable");
      },
    });
    expect(() =>
      systemLogger.error("write failed", { requestId: "request-1" }),
    ).not.toThrow();
    await vi.waitFor(() =>
      expect(error).toHaveBeenCalledWith(
        "systemLogger.write.failed",
        expect.objectContaining({
          entry: expect.objectContaining({ message: "write failed" }),
          error: expect.any(Error),
        }),
      ),
    );
    expect(fixture.values.size).toBe(0);
  });
});
