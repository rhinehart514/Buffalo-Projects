// oxlint-disable anti-slop/no-module-mocking -- auth route tests isolate Firebase and rate-limit boundaries.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  verifyAuth,
  enforceApiRateLimit,
  updateUser,
  generateEmailVerificationLink,
  syncBuilderEmailFromAuth,
} = vi.hoisted(() => ({
  verifyAuth: vi.fn(),
  enforceApiRateLimit: vi.fn(),
  updateUser: vi.fn(),
  generateEmailVerificationLink: vi.fn(),
  syncBuilderEmailFromAuth: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ verifyAuth }));
vi.mock("@/middleware/rateLimit", () => ({ enforceApiRateLimit }));
vi.mock("@/services/builderIdentityService", () => ({
  syncBuilderEmailFromAuth,
}));
vi.mock("@/services/firebaseAdmin", () => ({
  adminAuth: { updateUser, generateEmailVerificationLink },
}));
vi.mock("@/utils/logger", () => ({
  logger: { warn: vi.fn(), error: vi.fn() },
}));

import { POST } from "../route";

type EmailInput = { newEmail?: string | number } | null;

function request(body: EmailInput): Request {
  return new Request("https://buffaloprojects.com/api/auth/change-email", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/auth/change-email", () => {
  const recentAuth = () => ({
    uid: "builder-1",
    email: "old@example.com",
    auth_time: Math.floor(Date.now() / 1000) - 30,
  });

  beforeEach(() => {
    vi.clearAllMocks();
    enforceApiRateLimit.mockResolvedValue({ allowed: true });
    verifyAuth.mockResolvedValue(recentAuth());
    updateUser.mockResolvedValue(undefined);
    syncBuilderEmailFromAuth.mockResolvedValue(undefined);
    generateEmailVerificationLink.mockResolvedValue(
      "https://example.com/verify",
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rate-limits before authentication and Firebase writes", async () => {
    const limited = Response.json(
      { error: "Too many requests" },
      { status: 429 },
    );
    enforceApiRateLimit.mockResolvedValueOnce({
      allowed: false,
      response: limited,
    });

    const response = await POST(request({ newEmail: "new@example.com" }));
    expect(response.status).toBe(429);
    expect(verifyAuth).not.toHaveBeenCalled();
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("uses one indistinguishable response for missing, invalid, and stale credentials", async () => {
    verifyAuth.mockResolvedValueOnce(null);
    const missing = await POST(request({ newEmail: "new@example.com" }));
    expect(missing.status).toBe(401);
    expect(await missing.json()).toEqual({
      error: "Incorrect current password.",
    });

    verifyAuth.mockResolvedValueOnce({
      uid: "builder-1",
      auth_time: Math.floor(Date.now() / 1000) - 301,
    });
    const stale = await POST(request({ newEmail: "new@example.com" }));
    expect(stale.status).toBe(401);
    expect(await stale.json()).toEqual({
      error: "Incorrect current password.",
    });
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("validates malformed JSON, null bodies, and invalid email values", async () => {
    const invalidJson = new Request(
      "https://buffaloprojects.com/api/auth/change-email",
      {
        method: "POST",
        body: "not-json",
      },
    );
    expect((await POST(invalidJson)).status).toBe(400);
    expect((await POST(request(null))).status).toBe(400);
    expect((await POST(request({ newEmail: "not-an-email" }))).status).toBe(
      400,
    );
    expect((await POST(request({ newEmail: 42 }))).status).toBe(400);
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("updates the normalized email and attempts verification without returning credentials", async () => {
    const response = await POST(request({ newEmail: "  New@Example.COM " }));

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(body).toEqual({ ok: true });
    expect(updateUser).toHaveBeenCalledWith("builder-1", {
      email: "new@example.com",
      emailVerified: false,
    });
    expect(generateEmailVerificationLink).toHaveBeenCalledWith(
      "new@example.com",
    );
    expect(syncBuilderEmailFromAuth).toHaveBeenCalledWith(
      "builder-1",
      "new@example.com",
    );
    expect(JSON.stringify(body)).not.toContain("token");
  });

  it("rolls Auth back when the Builder-owned email cannot be synchronized", async () => {
    syncBuilderEmailFromAuth.mockRejectedValueOnce(
      new Error("Firestore unavailable"),
    );

    const response = await POST(request({ newEmail: "new@example.com" }));

    expect(response.status).toBe(500);
    expect(updateUser).toHaveBeenNthCalledWith(1, "builder-1", {
      email: "new@example.com",
      emailVerified: false,
    });
    expect(updateUser).toHaveBeenNthCalledWith(2, "builder-1", {
      email: "old@example.com",
    });
    expect(generateEmailVerificationLink).not.toHaveBeenCalled();
  });

  it("hides email collisions and maps provider validation errors safely", async () => {
    updateUser.mockRejectedValueOnce({ code: "auth/email-already-exists" });
    const collision = await POST(request({ newEmail: "taken@example.com" }));
    expect(collision.status).toBe(200);
    expect(await collision.json()).toEqual({ ok: true });

    updateUser.mockRejectedValueOnce({ code: "auth/invalid-email" });
    const invalid = await POST(request({ newEmail: "invalid@example.com" }));
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toEqual({ error: "Invalid email" });
  });

  it("continues after verification-link failure and hides unrelated provider errors", async () => {
    generateEmailVerificationLink.mockRejectedValueOnce(
      new Error("link token"),
    );
    const verified = await POST(request({ newEmail: "new@example.com" }));
    expect(verified.status).toBe(200);

    updateUser.mockRejectedValueOnce(new Error("Firebase internals"));
    const failed = await POST(request({ newEmail: "other@example.com" }));
    expect(failed.status).toBe(500);
    const failureBody = await failed.json();
    expect(failureBody).toEqual({ error: "Failed to update email" });
    expect(JSON.stringify(failureBody)).not.toContain("Firebase");
  });
});
