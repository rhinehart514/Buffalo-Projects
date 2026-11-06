import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as identity from "@/builders/identity";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

import { POST } from "./route";

beforeEach(() => {
  installAdminNetworkFixture("builder-1", "builder@example.org");
});
afterEach(() => {
  vi.restoreAllMocks();
  restoreAdminNetworkFixture();
});

function request(body: string, authorized = true) {
  return new Request("https://buffaloprojects.com/api/builder/me/handle", {
    method: "POST",
    headers: authorized ? { Authorization: "Bearer token" } : {},
    body,
  });
}

describe("POST /api/builder/me/handle", () => {
  it("requires a builder token and a nonempty string handle", async () => {
    const change = vi.spyOn(identity, "changeBuilderHandle");
    expect((await POST(request('{"handle":"new-handle"}', false))).status).toBe(
      401,
    );
    for (const body of ["{", "{}", '{"handle":42}']) {
      const response = await POST(request(body));
      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toEqual({
        error: "handle is required",
      });
    }
    expect(change).not.toHaveBeenCalled();
  });

  it("passes the authenticated UID to the handle service", async () => {
    const change = vi
      .spyOn(identity, "changeBuilderHandle")
      .mockResolvedValue({ handle: "new-handle" });
    const response = await POST(request('{"handle":"new-handle"}'));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ handle: "new-handle" });
    expect(change).toHaveBeenCalledWith("builder-1", "new-handle");
  });

  it.each([
    ["BUILDER_NOT_FOUND", 404],
    ["HANDLE_TAKEN", 409],
    ["HANDLE_RATE_LIMITED", 429],
    ["HANDLE_INVALID", 400],
  ] as const)("maps %s to HTTP %s", async (code, status) => {
    vi.spyOn(identity, "changeBuilderHandle").mockRejectedValue(
      new identity.BuilderIdentityError(code, "Rejected"),
    );
    const response = await POST(request('{"handle":"new-handle"}'));
    expect(response.status).toBe(status);
    await expect(response.json()).resolves.toEqual({ error: "Rejected" });
  });
});
