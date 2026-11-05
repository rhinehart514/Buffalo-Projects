// oxlint-disable anti-slop/no-module-mocking -- isolate owner auth and canonical lifecycle service mapping.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { revokeVouchToken, verifyApiKey, verifyBuilderSubject } = vi.hoisted(
  () => ({
    revokeVouchToken: vi.fn(),
    verifyApiKey: vi.fn(),
    verifyBuilderSubject: vi.fn(),
  }),
);

vi.mock("@/lib/http/networkAuth", () => ({ verifyBuilderSubject }));
vi.mock("@/lib/http/apiKeyAuth", () => ({ verifyApiKey }));
vi.mock("@/services/vouchService", () => ({ revokeVouchToken }));

import { DELETE } from "../route";

const decoded = { uid: "builder-1" };

function request(): Request {
  return new Request("http://localhost/api/builder/me/vouch-tokens/token-1", {
    method: "DELETE",
  });
}

function context(id = "token-1") {
  return { params: Promise.resolve({ id }) };
}

describe("DELETE /api/builder/me/vouch-tokens/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyBuilderSubject.mockResolvedValue(decoded);
    verifyApiKey.mockResolvedValue(null);
    revokeVouchToken.mockResolvedValue({ ok: true });
  });

  it("requires session or API-key ownership before cancellation", async () => {
    verifyBuilderSubject.mockResolvedValue(null);
    verifyApiKey.mockResolvedValue(null);

    const response = await DELETE(request(), context());

    expect(response.status).toBe(401);
    expect(revokeVouchToken).not.toHaveBeenCalled();
  });

  it("allows the same API-key authority used to issue a request", async () => {
    verifyBuilderSubject.mockResolvedValue(null);
    verifyApiKey.mockResolvedValue(decoded);

    const response = await DELETE(request(), context());

    expect(response.status).toBe(204);
    expect(revokeVouchToken).toHaveBeenCalledWith("builder-1", "token-1");
  });

  it.each([
    {
      result: { ok: false, reason: "not_found" },
      status: 404,
      body: { error: "Token not found" },
    },
    {
      result: { ok: false, reason: "not_authorized" },
      status: 403,
      body: { error: "Not authorized" },
    },
  ])(
    "maps $result.reason without exposing stored state",
    async ({ result, status, body }) => {
      revokeVouchToken.mockResolvedValueOnce(result);

      const response = await DELETE(request(), context());

      expect(response.status).toBe(status);
      await expect(response.json()).resolves.toEqual(body);
    },
  );

  it("returns idempotent success and disables caching", async () => {
    const first = await DELETE(request(), context());
    const repeated = await DELETE(request(), context());

    expect(first.status).toBe(204);
    expect(repeated.status).toBe(204);
    expect(first.headers.get("cache-control")).toBe("private, no-store");
    expect(revokeVouchToken).toHaveBeenCalledTimes(2);
    expect(revokeVouchToken).toHaveBeenNthCalledWith(1, "builder-1", "token-1");
  });

  it("returns one generic error when the atomic cancellation fails", async () => {
    revokeVouchToken.mockRejectedValueOnce(new Error("transaction failed"));

    const response = await DELETE(request(), context());

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Failed to revoke vouch token",
    });
  });
});
