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

import { verifyAdmin } from "../adminAuth";

function request() {
  return new Request("http://localhost/api/admin", {
    headers: { Authorization: "Bearer token" },
  });
}

describe("verifyAdmin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("accepts an auth-provider admin custom claim", async () => {
    const decoded = { uid: "admin-1", email: "admin@example.com", admin: true };
    verifyIdTokenMock.mockResolvedValue(decoded);

    await expect(verifyAdmin(request())).resolves.toBe(decoded);
    expect(verifyIdTokenMock).toHaveBeenCalledWith("token", true);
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
