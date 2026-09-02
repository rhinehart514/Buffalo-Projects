import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Hoisted mock for firebase-admin auth ─────────────────────────────
const { mockVerifyIdToken, mockBuilderGet, mockBuilderDoc, mockCollection } =
  vi.hoisted(() => {
    return {
      mockVerifyIdToken: vi.fn(),
      mockBuilderGet: vi.fn(),
      mockBuilderDoc: vi.fn(),
      mockCollection: vi.fn(),
    };
  });

vi.mock("@/services/firebaseAdmin", () => ({
  adminAuth: {
    verifyIdToken: mockVerifyIdToken,
  },
  adminDb: {
    collection: mockCollection,
  },
}));

import { verifyAuth } from "../auth";

beforeEach(() => {
  vi.clearAllMocks();
  mockBuilderGet.mockResolvedValue({ exists: false });
  mockBuilderDoc.mockReturnValue({ get: mockBuilderGet });
  mockCollection.mockReturnValue({ doc: mockBuilderDoc });
});

describe("verifyAuth", () => {
  it("returns the decoded token for an active Builder", async () => {
    const decoded = { uid: "user-1", email: "test@example.com" };
    mockVerifyIdToken.mockResolvedValueOnce(decoded);
    mockBuilderGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ status: "active" }),
    });

    const request = new Request("http://localhost/api/test", {
      headers: { Authorization: "Bearer valid-token-123" },
    });

    const result = await verifyAuth(request);
    expect(result).toEqual(decoded);
    // checkRevoked=true so suspended/soft-deleted builders are rejected on
    // their next request rather than riding an existing token for up to an hour.
    expect(mockVerifyIdToken).toHaveBeenCalledWith("valid-token-123", true);
    expect(mockCollection).toHaveBeenCalledWith("builders");
    expect(mockBuilderDoc).toHaveBeenCalledWith("user-1");
  });

  it("allows a valid Auth user with no Builder to create their account", async () => {
    const decoded = { uid: "new-user" };
    mockVerifyIdToken.mockResolvedValueOnce(decoded);

    const result = await verifyAuth(
      new Request("http://localhost/api/builder", {
        headers: { Authorization: "Bearer new-user-token" },
      }),
    );

    expect(result).toEqual(decoded);
    expect(mockBuilderDoc).toHaveBeenCalledWith("new-user");
  });

  it("rejects a missing Builder when an owner aggregate requires one", async () => {
    mockVerifyIdToken.mockResolvedValueOnce({ uid: "orphan-user" });

    const result = await verifyAuth(
      new Request("http://localhost/api/builder/projects", {
        headers: { Authorization: "Bearer orphan-token" },
      }),
      { requireBuilder: true },
    );

    expect(result).toBeNull();
  });

  it("keeps legacy Builders without a status enabled", async () => {
    const decoded = { uid: "legacy-user" };
    mockVerifyIdToken.mockResolvedValueOnce(decoded);
    mockBuilderGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ handle: "legacy" }),
    });

    const result = await verifyAuth(
      new Request("http://localhost/api/test", {
        headers: { Authorization: "Bearer legacy-token" },
      }),
    );

    expect(result).toEqual(decoded);
  });

  it.each(["suspended", "deleted", "disabled"])(
    "rejects a valid token when the Builder status is %s",
    async (status) => {
      mockVerifyIdToken.mockResolvedValueOnce({ uid: "disabled-user" });
      mockBuilderGet.mockResolvedValueOnce({
        exists: true,
        data: () => ({ status }),
      });

      const result = await verifyAuth(
        new Request("http://localhost/api/test", {
          headers: { Authorization: "Bearer still-valid-token" },
        }),
      );

      expect(result).toBeNull();
    },
  );

  it("rejects an existing Builder with the legacy disabled flag", async () => {
    mockVerifyIdToken.mockResolvedValueOnce({ uid: "disabled-user" });
    mockBuilderGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ status: "active", disabled: true }),
    });

    const result = await verifyAuth(
      new Request("http://localhost/api/test", {
        headers: { Authorization: "Bearer still-valid-token" },
      }),
    );

    expect(result).toBeNull();
  });

  it("fails closed when Builder status cannot be read", async () => {
    mockVerifyIdToken.mockResolvedValueOnce({ uid: "user-1" });
    mockBuilderGet.mockRejectedValueOnce(new Error("Firestore unavailable"));

    const result = await verifyAuth(
      new Request("http://localhost/api/test", {
        headers: { Authorization: "Bearer valid-token" },
      }),
    );

    expect(result).toBeNull();
  });

  it("returns null when Authorization header is missing", async () => {
    const request = new Request("http://localhost/api/test");

    const result = await verifyAuth(request);
    expect(result).toBeNull();
    expect(mockBuilderGet).not.toHaveBeenCalled();
    expect(mockVerifyIdToken).not.toHaveBeenCalled();
  });

  it("returns null when Authorization header is not Bearer format", async () => {
    const request = new Request("http://localhost/api/test", {
      headers: { Authorization: "Basic dXNlcjpwYXNz" },
    });

    const result = await verifyAuth(request);
    expect(result).toBeNull();
    expect(mockBuilderGet).not.toHaveBeenCalled();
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
