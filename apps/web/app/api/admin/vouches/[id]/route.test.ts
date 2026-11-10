import { afterEach, describe, expect, it, vi } from "vitest";

import { adminAuth } from "@/services/firebaseAdmin";
import * as vouchService from "@/vouches/vouchService";

import { PATCH } from "./route";

const context = { params: Promise.resolve({ id: "vouch-1" }) };

function authenticateAsAdmin() {
  Object.defineProperty(adminAuth, "verifyIdToken", {
    configurable: true,
    value: vi.fn().mockResolvedValue({ uid: "admin-1", admin: true }),
  });
}

function request(body: string, authorized = true) {
  return new Request("https://buffaloprojects.com/api/admin/vouches/vouch-1", {
    method: "PATCH",
    headers: authorized ? { Authorization: "Bearer token" } : {},
    body,
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(adminAuth, "verifyIdToken");
});

describe("PATCH /api/admin/vouches/[id]", () => {
  it("rejects anonymous updates before reading the body", async () => {
    const response = await PATCH(request("{", false), context);
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("requires a JSON boolean with no extra fields", async () => {
    authenticateAsAdmin();
    for (const body of [
      "{",
      '{"visible":"false"}',
      '{"visible":true,"other":1}',
    ]) {
      const response = await PATCH(request(body), context);
      expect(response.status).toBe(400);
    }
  });

  it("persists the moderator identity and visibility", async () => {
    authenticateAsAdmin();
    const update = vi
      .spyOn(vouchService, "setVouchVisibility")
      .mockResolvedValue(true);
    const response = await PATCH(request('{"visible":false}'), context);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      data: { id: "vouch-1", visible: false },
    });
    expect(update).toHaveBeenCalledWith({
      id: "vouch-1",
      visible: false,
      moderatorId: "admin-1",
    });
  });

  it("returns 404 for a missing vouch and 500 for a failed update", async () => {
    authenticateAsAdmin();
    const update = vi
      .spyOn(vouchService, "setVouchVisibility")
      .mockResolvedValue(false);
    const missing = await PATCH(request('{"visible":true}'), context);
    expect(missing.status).toBe(404);
    await expect(missing.json()).resolves.toEqual({ error: "Vouch not found" });
    update.mockRejectedValue(new Error("database offline"));
    const failed = await PATCH(request('{"visible":true}'), context);
    expect(failed.status).toBe(500);
    await expect(failed.json()).resolves.toEqual({
      error: "Failed to update vouch",
    });
  });
});
