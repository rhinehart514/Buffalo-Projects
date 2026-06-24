import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Hoisted mock for firebase-admin auth ─────────────────────────────
const { mockVerifyIdToken } = vi.hoisted(() => {
  return {
    mockVerifyIdToken: vi.fn(),
  };
});

vi.mock("@/services/firebaseAdmin", () => ({
  adminAuth: {
    verifyIdToken: mockVerifyIdToken,
  },
}));

import { verifyAuth } from "../auth";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("verifyAuth", () => {
  it("returns decoded token for valid Bearer token", async () => {
    const decoded = { uid: "user-1", email: "test@example.com" };
    mockVerifyIdToken.mockResolvedValueOnce(decoded);

    const request = new Request("http://localhost/api/test", {
      headers: { Authorization: "Bearer valid-token-123" },
    });

    const result = await verifyAuth(request);
    expect(result).toEqual(decoded);
    // checkRevoked=true so suspended/soft-deleted builders are rejected on
    // their next request rather than riding an existing token for up to an hour.
    expect(mockVerifyIdToken).toHaveBeenCalledWith("valid-token-123", true);
  });

  it("returns null when Authorization header is missing", async () => {
    const request = new Request("http://localhost/api/test");

    const result = await verifyAuth(request);
    expect(result).toBeNull();
    expect(mockVerifyIdToken).not.toHaveBeenCalled();
  });

  it("returns null when Authorization header is not Bearer format", async () => {
    const request = new Request("http://localhost/api/test", {
      headers: { Authorization: "Basic dXNlcjpwYXNz" },
    });

    const result = await verifyAuth(request);
    expect(result).toBeNull();
    expect(mockVerifyIdToken).not.toHaveBeenCalled();
  });

  it("returns null when Authorization header is just 'Bearer' with no token", async () => {
    const request = new Request("http://localhost/api/test", {
      headers: { Authorization: "Bearer" },
    });

    const result = await verifyAuth(request);
    expect(result).toBeNull();
    expect(mockVerifyIdToken).not.toHaveBeenCalled();
  });

  it("returns null when token verification fails (expired token)", async () => {
    mockVerifyIdToken.mockRejectedValueOnce(
      new Error("Firebase ID token has expired"),
    );

    const request = new Request("http://localhost/api/test", {
      headers: { Authorization: "Bearer expired-token" },
    });

    const result = await verifyAuth(request);
    expect(result).toBeNull();
  });

  it("returns null when token verification throws any error", async () => {
    mockVerifyIdToken.mockRejectedValueOnce(new Error("Decoding error"));

    const request = new Request("http://localhost/api/test", {
      headers: { Authorization: "Bearer malformed-token" },
    });

    const result = await verifyAuth(request);
    expect(result).toBeNull();
  });

  it("extracts token correctly — slice(7) includes any extra whitespace", async () => {
    const decoded = { uid: "user-2" };
    mockVerifyIdToken.mockResolvedValueOnce(decoded);

    const request = new Request("http://localhost/api/test", {
      headers: { Authorization: "Bearer   token-with-leading-spaces" },
    });

    const result = await verifyAuth(request);
    expect(result).toEqual(decoded);
    expect(mockVerifyIdToken).toHaveBeenCalledWith(
      "  token-with-leading-spaces",
      true,
    );
  });
});
