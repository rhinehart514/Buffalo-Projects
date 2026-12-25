// oxlint-disable anti-slop/no-module-mocking -- auth route tests isolate Firebase and rate-limit boundaries.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  verifyBuilderSubject,
  enforceApiRateLimit,
  generateVerifyAndChangeEmailLink,
  sendMail,
} = vi.hoisted(() => ({
  verifyBuilderSubject: vi.fn(),
  enforceApiRateLimit: vi.fn(),
  generateVerifyAndChangeEmailLink: vi.fn(),
  sendMail: vi.fn(),
}));

vi.mock("@/builders/requestAuth", () => ({ verifyBuilderSubject }));
vi.mock("@/services/http/requestRateLimit", () => ({ enforceApiRateLimit }));
vi.mock("@/services/emailTransport", () => ({
  smtpFromAddress: () => "Buffalo <hello@example.com>",
  createSmtpTransport: () => ({ sendMail }),
}));
vi.mock("@/services/firebaseAdmin", () => ({
  adminAuth: { generateVerifyAndChangeEmailLink },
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
    authTime: Math.floor(Date.now() / 1000) - 30,
  });

  beforeEach(() => {
    vi.clearAllMocks();
    enforceApiRateLimit.mockResolvedValue({ allowed: true });
    verifyBuilderSubject.mockResolvedValue(recentAuth());
    generateVerifyAndChangeEmailLink.mockResolvedValue(
      "https://example.com/verify",
    );
    sendMail.mockResolvedValue(undefined);
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("SMTP_USER", "smtp-user");
    vi.stubEnv("SMTP_PASS", "smtp-pass");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sends through Resend instead of SMTP when RESEND_API_KEY is set", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    const fetcher = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);

    const response = await POST(request({ newEmail: "new@example.com" }));

    expect(response.status).toBe(200);
    expect(sendMail).not.toHaveBeenCalled();
    expect(fetcher).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("reports an unconfigured mail provider as a delivery failure", async () => {
    vi.stubEnv("SMTP_USER", "");
    const response = await POST(request({ newEmail: "new@example.com" }));
    expect(response.status).toBe(503);
    expect(sendMail).not.toHaveBeenCalled();
    expect(generateVerifyAndChangeEmailLink).not.toHaveBeenCalled();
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
    expect(verifyBuilderSubject).not.toHaveBeenCalled();
    expect(generateVerifyAndChangeEmailLink).not.toHaveBeenCalled();
  });

  it("uses one indistinguishable response for missing, invalid, and stale credentials", async () => {
    verifyBuilderSubject.mockResolvedValueOnce(null);
    const missing = await POST(request({ newEmail: "new@example.com" }));
    expect(missing.status).toBe(401);
    expect(await missing.json()).toEqual({
      error: "Incorrect current password.",
    });

    verifyBuilderSubject.mockResolvedValueOnce({
      uid: "builder-1",
      authTime: Math.floor(Date.now() / 1000) - 301,
    });
    const stale = await POST(request({ newEmail: "new@example.com" }));
    expect(stale.status).toBe(401);
    expect(await stale.json()).toEqual({
      error: "Incorrect current password.",
    });
    expect(generateVerifyAndChangeEmailLink).not.toHaveBeenCalled();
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
    expect(generateVerifyAndChangeEmailLink).not.toHaveBeenCalled();
  });

  it("sends a verify-before-change link without changing the account", async () => {
    const response = await POST(request({ newEmail: "  New@Example.COM " }));

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(body).toEqual({ ok: true });
    expect(generateVerifyAndChangeEmailLink).toHaveBeenCalledWith(
      "old@example.com",
      "new@example.com",
    );
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "new@example.com",
        text: expect.stringContaining("https://example.com/verify"),
      }),
    );
    expect(JSON.stringify(body)).not.toContain("token");
  });

  it("hides email collisions and maps provider validation errors safely", async () => {
    generateVerifyAndChangeEmailLink.mockRejectedValueOnce({
      code: "auth/email-already-exists",
    });
    const collision = await POST(request({ newEmail: "taken@example.com" }));
    expect(collision.status).toBe(200);
    expect(await collision.json()).toEqual({ ok: true });

    generateVerifyAndChangeEmailLink.mockRejectedValueOnce({
      code: "auth/invalid-email",
    });
    const invalid = await POST(request({ newEmail: "invalid@example.com" }));
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toEqual({ error: "Invalid email" });
  });

  it("reports delivery failure instead of claiming that a link was sent", async () => {
    sendMail.mockRejectedValueOnce(new Error("SMTP unavailable"));
    const failed = await POST(request({ newEmail: "other@example.com" }));
    expect(failed.status).toBe(503);
    const failureBody = await failed.json();
    expect(failureBody).toEqual({ error: "Could not send confirmation email" });
    expect(JSON.stringify(failureBody)).not.toContain("SMTP");
  });
});
