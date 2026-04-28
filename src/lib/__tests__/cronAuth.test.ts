import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createHmac } from "crypto";

// ── Import under test ────────────────────────────────────────────────
import { isAuthorizedCron } from "../cronAuth";

// ── Helpers ──────────────────────────────────────────────────────────
function createMockRequest(headers: Record<string, string> = {}): Request {
  return {
    headers: {
      get: (name: string) => headers[name.toLowerCase()] || null,
    },
  } as unknown as Request;
}

function generateVercelSignature(secret: string): string {
  return createHmac("sha256", secret).update("").digest("hex");
}

// ── Tests ────────────────────────────────────────────────────────────
describe("isAuthorizedCron", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("returns false when CRON_SECRET is not set", () => {
    delete process.env["CRON_SECRET"];

    const request = createMockRequest({
      authorization: "Bearer some-token",
    });

    expect(isAuthorizedCron(request)).toBe(false);
  });

  it("returns true with valid Bearer token", () => {
    process.env["CRON_SECRET"] = "test-cron-secret";

    const request = createMockRequest({
      authorization: "Bearer test-cron-secret",
    });

    expect(isAuthorizedCron(request)).toBe(true);
  });

  it("returns false with invalid Bearer token", () => {
    process.env["CRON_SECRET"] = "test-cron-secret";

    const request = createMockRequest({
      authorization: "Bearer wrong-secret",
    });

    expect(isAuthorizedCron(request)).toBe(false);
  });

  it("returns false with missing authorization header", () => {
    process.env["CRON_SECRET"] = "test-cron-secret";

    const request = createMockRequest({});

    expect(isAuthorizedCron(request)).toBe(false);
  });

  it("returns true with valid Vercel cron signature", () => {
    const secret = "test-cron-secret";
    process.env["CRON_SECRET"] = secret;

    const validSignature = generateVercelSignature(secret);
    const request = createMockRequest({
      "x-vercel-cron-signature": validSignature,
    });

    expect(isAuthorizedCron(request)).toBe(true);
  });

  it("returns false with invalid Vercel cron signature", () => {
    process.env["CRON_SECRET"] = "test-cron-secret";

    const request = createMockRequest({
      "x-vercel-cron-signature": "invalid-signature-hex",
    });

    expect(isAuthorizedCron(request)).toBe(false);
  });

  it("returns false with wrong signature (different secret)", () => {
    process.env["CRON_SECRET"] = "test-cron-secret";

    // Generate signature with different secret
    const wrongSignature = generateVercelSignature("different-secret");
    const request = createMockRequest({
      "x-vercel-cron-signature": wrongSignature,
    });

    expect(isAuthorizedCron(request)).toBe(false);
  });

  it("prefers Vercel signature over Bearer token when both present", () => {
    const secret = "test-cron-secret";
    process.env["CRON_SECRET"] = secret;

    const validSignature = generateVercelSignature(secret);
    const request = createMockRequest({
      "x-vercel-cron-signature": validSignature,
      authorization: "Bearer wrong-secret",
    });

    // Should pass because Vercel signature is valid (checked first)
    expect(isAuthorizedCron(request)).toBe(true);
  });

  it("falls back to Bearer token when Vercel signature is invalid", () => {
    process.env["CRON_SECRET"] = "test-cron-secret";

    const request = createMockRequest({
      "x-vercel-cron-signature": "invalid",
      authorization: "Bearer test-cron-secret",
    });

    expect(isAuthorizedCron(request)).toBe(true);
  });

  it("handles malformed signature gracefully", () => {
    process.env["CRON_SECRET"] = "test-cron-secret";

    const request = createMockRequest({
      "x-vercel-cron-signature": "not-valid-hex-!!!",
    });

    expect(isAuthorizedCron(request)).toBe(false);
  });
});
