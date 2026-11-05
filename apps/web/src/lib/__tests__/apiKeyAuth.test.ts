import { beforeEach, describe, expect, it, vi } from "vitest";

const { collectionMock, whereMock, limitMock, getMock } = vi.hoisted(() => ({
  collectionMock: vi.fn(),
  whereMock: vi.fn(),
  limitMock: vi.fn(),
  getMock: vi.fn(),
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: collectionMock },
}));

import { verifyApiKey } from "@/lib/http/apiKeyAuth";

const apiKey = "bp_test-key";

function request(): Request {
  return new Request("http://localhost/api/builder/projects", {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
}

function matchingBuilder(data: Record<string, unknown>) {
  getMock.mockResolvedValue({
    empty: false,
    docs: [{ id: "builder-1", data: () => data }],
  });
}

describe("verifyApiKey", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    collectionMock.mockReturnValue({ where: whereMock });
    whereMock.mockReturnValue({ limit: limitMock });
    limitMock.mockReturnValue({ get: getMock });
  });

  it("returns the matching active builder identity", async () => {
    matchingBuilder({
      email: "builder@example.com",
      status: "active",
      apiKeyExpiresAt: new Date(Date.now() + 60_000).toISOString(),
    });

    await expect(verifyApiKey(request())).resolves.toEqual({
      uid: "builder-1",
      email: "builder@example.com",
    });
  });

  it("accepts a newly issued key before its expiry", async () => {
    matchingBuilder({
      email: "builder@example.com",
      status: "active",
      apiKeyExpiresAt: new Date(Date.now() + 60_000).toISOString(),
    });

    await expect(verifyApiKey(request())).resolves.toMatchObject({
      uid: "builder-1",
    });
  });

  it("rejects an expired or malformed key expiry", async () => {
    for (const apiKeyExpiresAt of [
      undefined,
      null,
      new Date(Date.now() - 1_000).toISOString(),
      "not-a-timestamp",
    ]) {
      matchingBuilder({
        email: "builder@example.com",
        status: "active",
        apiKeyExpiresAt,
      });

      await expect(verifyApiKey(request())).resolves.toBeNull();
    }
  });

  it.each([
    ["suspended", { status: "suspended" }],
    ["deleted", { status: "deleted" }],
    ["disabled by status", { status: "disabled" }],
    ["disabled by flag", { disabled: true }],
  ])("rejects a %s builder", async (_label, data) => {
    matchingBuilder(data);

    await expect(verifyApiKey(request())).resolves.toBeNull();
  });

  it("rejects requests without a bp_ bearer token", async () => {
    await expect(
      verifyApiKey(
        new Request("http://localhost/api/builder/projects", {
          headers: { Authorization: "Bearer regular-token" },
        }),
      ),
    ).resolves.toBeNull();
    expect(collectionMock).not.toHaveBeenCalled();
  });

  it("fails closed when the credential lookup fails", async () => {
    getMock.mockRejectedValue(new Error("Firestore unavailable"));

    await expect(verifyApiKey(request())).resolves.toBeNull();
  });
});
