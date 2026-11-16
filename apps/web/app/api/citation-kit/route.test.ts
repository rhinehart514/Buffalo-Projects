import { afterEach, describe, expect, it, vi } from "vitest";

import { GET, PUT } from "./route";

import { adminAuth, adminDb } from "@/services/firebaseAdmin";

afterEach(() => {
  Reflect.deleteProperty(adminAuth, "verifyIdToken");
  Reflect.deleteProperty(adminDb, "collection");
});

const URL = "https://buffaloprojects.com/api/citation-kit";

describe("/api/citation-kit route", () => {
  it("rejects requests without a Builder token before reading or writing", async () => {
    for (const response of [
      await GET(new Request(URL)),
      await PUT(new Request(URL, { method: "PUT" })),
    ]) {
      expect(response.status).toBe(401);
      await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
      expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    }
  });

  it("refuses a signed-in Builder's malformed occupation code", async () => {
    Object.defineProperty(adminAuth, "verifyIdToken", {
      configurable: true,
      value: vi.fn().mockResolvedValue({ uid: "builder-1" }),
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
      new Request(URL, {
        method: "PUT",
        headers: { Authorization: "Bearer builder-token" },
        body: JSON.stringify({ action: "save", socCode: "nurses" }),
      }),
    );
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Check the occupation and try again.",
    });
  });
});
