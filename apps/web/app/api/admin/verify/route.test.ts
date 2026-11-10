import { afterEach, describe, expect, it, vi } from "vitest";

import { adminAuth } from "@/services/firebaseAdmin";

import { GET } from "./route";

afterEach(() => Reflect.deleteProperty(adminAuth, "verifyIdToken"));

describe("GET /api/admin/verify", () => {
  it("reports false without credentials and true for an admin claim", async () => {
    const anonymous = await GET(
      new Request("https://buffaloprojects.com/api/admin/verify"),
    );
    expect(anonymous.status).toBe(200);
    await expect(anonymous.json()).resolves.toEqual({ isAdmin: false });

    Object.defineProperty(adminAuth, "verifyIdToken", {
      configurable: true,
      value: vi.fn().mockResolvedValue({ uid: "admin-1", admin: true }),
    });
    const authorized = await GET(
      new Request("https://buffaloprojects.com/api/admin/verify", {
        headers: { Authorization: "Bearer token" },
      }),
    );
    expect(authorized.status).toBe(200);
    await expect(authorized.json()).resolves.toEqual({ isAdmin: true });
  });
});
