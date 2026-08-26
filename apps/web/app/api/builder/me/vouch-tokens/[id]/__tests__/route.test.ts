// oxlint-disable anti-slop/no-module-mocking -- isolate auth ownership and token revocation persistence.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { docGet, docUpdate, verifyAuth } = vi.hoisted(() => ({
  docGet: vi.fn(),
  docUpdate: vi.fn(),
  verifyAuth: vi.fn(),
}));

const doc = { get: docGet, update: docUpdate };
const collection = { doc: vi.fn(() => doc) };

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "SERVER_TIMESTAMP" },
}));
vi.mock("@/lib/auth", () => ({ verifyAuth }));
vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: vi.fn(() => collection) },
}));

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
    verifyAuth.mockResolvedValue(decoded);
    docGet.mockResolvedValue({
      exists: true,
      data: () => ({ builderId: "builder-1" }),
    });
    docUpdate.mockResolvedValue(undefined);
  });

  it("requires authentication before reading the token", async () => {
    verifyAuth.mockResolvedValue(null);

    const response = await DELETE(request(), context());

    expect(response.status).toBe(401);
    expect(docGet).not.toHaveBeenCalled();
  });

  it("returns not found without attempting a write", async () => {
    docGet.mockResolvedValue({ exists: false, data: () => undefined });

    const response = await DELETE(request(), context("missing"));

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: "Token not found" });
    expect(docUpdate).not.toHaveBeenCalled();
  });

  it("enforces token ownership and rejects malformed stored records", async () => {
    docGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ builderId: "builder-2" }),
    });
    const foreign = await DELETE(request(), context("foreign"));
    expect(foreign.status).toBe(403);

    docGet.mockResolvedValueOnce({ exists: true, data: () => ({ builderId: 42 }) });
    const malformed = await DELETE(request(), context("malformed"));
    expect(malformed.status).toBe(403);
    expect(docUpdate).not.toHaveBeenCalled();
  });

  it("revokes an owned token idempotently and disables caching", async () => {
    const response = await DELETE(request(), context());

    expect(response.status).toBe(204);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(docUpdate).toHaveBeenCalledWith({
      revokedAt: "SERVER_TIMESTAMP",
      redeemed: true,
    });
  });

  it("returns generic errors for read and revoke failures", async () => {
    docGet.mockRejectedValueOnce(new Error("read failed"));
    const readFailure = await DELETE(request(), context());
    expect(readFailure.status).toBe(500);
    await expect(readFailure.json()).resolves.toEqual({
      error: "Failed to load vouch token",
    });

    docGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ builderId: "builder-1" }),
    });
    docUpdate.mockRejectedValueOnce(new Error("write failed"));
    const writeFailure = await DELETE(request(), context());
    expect(writeFailure.status).toBe(500);
    await expect(writeFailure.json()).resolves.toEqual({
      error: "Failed to revoke vouch token",
    });
  });
});
