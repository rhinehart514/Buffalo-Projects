import { afterEach, describe, expect, it, vi } from "vitest";

import { GET, PUT } from "./route";

import { adminAuth, adminDb } from "@/services/firebaseAdmin";

afterEach(() => {
  Reflect.deleteProperty(adminAuth, "verifyIdToken");
  Reflect.deleteProperty(adminDb, "collection");
});

function request(method: "GET" | "PUT") {
  return new Request("https://buffaloprojects.com/api/alerts", { method });
}

describe("/api/alerts route", () => {
  it("rejects requests without a Builder token before reading or writing alerts", async () => {
    const read = await GET(request("GET"));
    expect(read.status).toBe(401);
    await expect(read.json()).resolves.toEqual({ error: "Unauthorized" });
    expect(read.headers.get("Cache-Control")).toBe("private, no-store");

    const write = await PUT(request("PUT"));
    expect(write.status).toBe(401);
    await expect(write.json()).resolves.toEqual({ error: "Unauthorized" });
    expect(write.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("validates a signed-in Builder mutation after authorization and rate limiting", async () => {
    Object.defineProperty(adminAuth, "verifyIdToken", {
      configurable: true,
      value: vi
        .fn()
        .mockResolvedValue({ uid: "builder-1", email_verified: false }),
    });
    Object.defineProperty(adminDb, "collection", {
      configurable: true,
      value: () => ({
        doc: () => ({
          get: async () => ({
            exists: true,
            data: () => ({ status: "active" }),
          }),
        }),
      }),
    });
    const response = await PUT(
      new Request("https://buffaloprojects.com/api/alerts", {
        method: "PUT",
        headers: { Authorization: "Bearer builder-token" },
        body: "{",
      }),
    );
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Check the fields and try again.",
    });
  });
});
