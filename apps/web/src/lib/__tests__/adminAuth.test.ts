import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyIdTokenMock, authLogMock } = vi.hoisted(() => ({
  verifyIdTokenMock: vi.fn(),
  authLogMock: vi.fn(),
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminAuth: { verifyIdToken: verifyIdTokenMock },
}));

vi.mock("@/services/systemLogger", () => ({
  systemLogger: { auth: authLogMock },
}));

import { verifyAdmin } from "@/lib/http/adminAuth";

function request() {
  return new Request("http://localhost/api/admin", {
    headers: { Authorization: "Bearer token" },
  });
}

describe("verifyAdmin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("ADMIN_EMAILS", "admin@example.com");
  });

  it("accepts an auth-provider admin custom claim", async () => {
    const decoded = { uid: "admin-1", email: "admin@example.com", admin: true };
    verifyIdTokenMock.mockResolvedValue(decoded);

    await expect(verifyAdmin(request())).resolves.toMatchObject({
      uid: decoded.uid,
      isAdmin: true,
    });
    expect(verifyIdTokenMock).toHaveBeenCalledWith("token", true);
  });

  it("requires verified ownership for an allowlisted email", async () => {
    const unverified = {
      uid: "builder-1",
      email: "admin@example.com",
      email_verified: false,
    };
    verifyIdTokenMock.mockResolvedValueOnce(unverified);
    await expect(verifyAdmin(request())).resolves.toBeNull();

    const verified = { ...unverified, email_verified: true };
    verifyIdTokenMock.mockResolvedValueOnce(verified);
    await expect(verifyAdmin(request())).resolves.toMatchObject({
      uid: verified.uid,
      emailVerified: true,
    });
  });

  it("rejects an ordinary authenticated user", async () => {
    verifyIdTokenMock.mockResolvedValue({
      uid: "builder-1",
      email: "builder@example.com",
    });

    await expect(verifyAdmin(request())).resolves.toBeNull();
    expect(authLogMock).toHaveBeenCalledWith(
      "warn",
      "Admin access denied",
      expect.objectContaining({ uid: "builder-1" }),
    );
  });

  it("rejects requests without a bearer token", async () => {
    await expect(
      verifyAdmin(new Request("http://localhost/api/admin")),
    ).resolves.toBeNull();
    expect(verifyIdTokenMock).not.toHaveBeenCalled();
  });
});
