// oxlint-disable anti-slop/no-module-mocking -- auth route tests isolate Firebase and rate-limit boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  verifyBuilderSubject,
  enforceApiRateLimit,
  updateUser,
  revokeRefreshTokens,
} = vi.hoisted(() => ({
  verifyBuilderSubject: vi.fn(),
  enforceApiRateLimit: vi.fn(),
  updateUser: vi.fn(),
  revokeRefreshTokens: vi.fn(),
}));

vi.mock("@/builders/requestAuth", () => ({ verifyBuilderSubject }));
vi.mock("@/services/http/requestRateLimit", () => ({ enforceApiRateLimit }));
vi.mock("@/services/firebaseAdmin", () => ({
  adminAuth: { updateUser, revokeRefreshTokens },
}));
vi.mock("@/utils/logger", () => ({ logger: { error: vi.fn() } }));

import { POST } from "../route";

type PasswordInput = { newPassword?: string | number } | null;

function request(body: PasswordInput): Request {
  return new Request("https://buffaloprojects.com/api/auth/change-password", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/auth/change-password", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    enforceApiRateLimit.mockResolvedValue({ allowed: true });
    verifyBuilderSubject.mockResolvedValue({
      uid: "builder-1",
      authTime: Math.floor(Date.now() / 1000) - 30,
    });
    updateUser.mockResolvedValue(undefined);
    revokeRefreshTokens.mockResolvedValue(undefined);
  });

  it("rate-limits and rejects missing or stale reauthentication", async () => {
    enforceApiRateLimit.mockResolvedValueOnce({
      allowed: false,
      response: Response.json({ error: "Too many requests" }, { status: 429 }),
    });
    expect((await POST(request({ newPassword: "StrongPass1" }))).status).toBe(
      429,
    );
    expect(verifyBuilderSubject).not.toHaveBeenCalled();

    verifyBuilderSubject.mockResolvedValueOnce(null);
    const missing = await POST(request({ newPassword: "StrongPass1" }));
    expect(missing.status).toBe(401);
    expect(await missing.json()).toEqual({
      error: "Incorrect current password.",
    });

    verifyBuilderSubject.mockResolvedValueOnce({
      uid: "builder-1",
      authTime: Math.floor(Date.now() / 1000) - 301,
    });
    const stale = await POST(request({ newPassword: "StrongPass1" }));
    expect(stale.status).toBe(401);
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("validates JSON, type, length, uppercase, and numeric requirements", async () => {
    const invalidJson = new Request(
      "https://buffaloprojects.com/api/auth/change-password",
      {
        method: "POST",
        body: "not-json",
      },
    );
    expect((await POST(invalidJson)).status).toBe(400);
    expect((await POST(request(null))).status).toBe(400);
    expect((await POST(request({ newPassword: 12345678 }))).status).toBe(400);
    expect((await POST(request({ newPassword: "short" }))).status).toBe(400);
    expect((await POST(request({ newPassword: "lowercase1" }))).status).toBe(
      400,
    );
    expect((await POST(request({ newPassword: "Uppercase" }))).status).toBe(
      400,
    );
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("changes the password without returning it and marks the response no-store", async () => {
    const response = await POST(request({ newPassword: "StrongPass1" }));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(body).toEqual({ ok: true });
    expect(updateUser).toHaveBeenCalledWith("builder-1", {
      password: "StrongPass1",
    });
    expect(revokeRefreshTokens).toHaveBeenCalledWith("builder-1");
    expect(revokeRefreshTokens.mock.invocationCallOrder[0]).toBeGreaterThan(
      updateUser.mock.invocationCallOrder[0] ?? Infinity,
    );
    expect(JSON.stringify(body)).not.toContain("StrongPass1");
  });

  it("does not revoke sessions when the update fails, and reports a failed revocation", async () => {
    updateUser.mockRejectedValueOnce(new Error("Firebase internals"));
    expect((await POST(request({ newPassword: "StrongPass1" }))).status).toBe(
      500,
    );
    expect(revokeRefreshTokens).not.toHaveBeenCalled();

    revokeRefreshTokens.mockRejectedValueOnce(new Error("revoke failed"));
    expect((await POST(request({ newPassword: "StrongPass1" }))).status).toBe(
      500,
    );
  });

  it("returns a generic safe error when Firebase rejects the change", async () => {
    updateUser.mockRejectedValueOnce(new Error("Firebase internals"));
    const response = await POST(request({ newPassword: "StrongPass1" }));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Unable to update your password. Try again.",
    });
  });
});
