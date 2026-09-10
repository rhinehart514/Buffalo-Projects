import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  accountSpy,
  enforceSpy,
  loggerErrorSpy,
  loggerWarnSpy,
  savePlanningSpy,
  submitSpy,
  verificationSpy,
} = vi.hoisted(() => ({
  accountSpy: vi.fn().mockResolvedValue(undefined),
  enforceSpy: vi.fn().mockResolvedValue(null),
  loggerErrorSpy: vi.fn(),
  loggerWarnSpy: vi.fn(),
  savePlanningSpy: vi.fn().mockResolvedValue(true),
  submitSpy: vi.fn(),
  verificationSpy: vi.fn().mockResolvedValue({ sent: true }),
}));

vi.mock("@/lib/rateLimit", () => ({
  enforce: enforceSpy,
  ipIdentifier: () => "ip:test",
}));

vi.mock("@/incubator/interest", () => ({
  saveCohortInterestPlanning: savePlanningSpy,
  submitCohortInterest: submitSpy,
}));

vi.mock("@/incubator/signupAccount", () => ({
  ensureCohortSignupAccount: accountSpy,
}));

vi.mock("@/incubator/interestEmail", () => ({
  sendCohortInterestVerification: verificationSpy,
}));

vi.mock("@/utils/logger", () => ({
  logger: { error: loggerErrorSpy, warn: loggerWarnSpy },
}));

import { isSameOriginCohortInterestRequest } from "../handler";
import { POST } from "../route";

interface TestRequestBody {
  groups?: string[];
  accessNeeds?: string;
  availability?: string[];
  communicationConsent?: boolean;
  company?: string;
  email?: string;
  exploration?: string;
  name?: string;
  participation?: string;
  planningToken?: string;
}

function request(body: TestRequestBody, origin = "http://localhost"): Request {
  return new Request("http://localhost/api/cohort-interest", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin,
    },
    body: JSON.stringify(body),
  });
}

function rawRequest(body: string, origin = "http://localhost"): Request {
  return new Request("http://localhost/api/cohort-interest", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin,
    },
    body,
  });
}

describe("POST /api/cohort-interest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("COHORT_INTEREST_ENABLED", undefined);
    enforceSpy.mockResolvedValue(null);
    accountSpy.mockResolvedValue(undefined);
    submitSpy.mockResolvedValue({
      ok: true,
      id: "ci_opaque",
      email: "builder@example.com",
      isNew: true,
      resubscribed: false,
      verificationRequired: false,
      shouldSendVerification: false,
      planningToken: "planning-receipt",
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([undefined, "planning-receipt"])(
    "rejects disabled intake before saving or emailing (planning token: %s)",
    async (planningToken) => {
      vi.stubEnv("COHORT_INTEREST_ENABLED", "false");
      const response = await POST(
        request({
          email: "builder@example.com",
          communicationConsent: true,
          planningToken,
        }),
      );

      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("no-store");
      await expect(response.json()).resolves.toEqual({
        error:
          "Cohort signup is temporarily unavailable. Please check back later.",
      });
      expect(submitSpy).not.toHaveBeenCalled();
      expect(accountSpy).not.toHaveBeenCalled();
      expect(savePlanningSpy).not.toHaveBeenCalled();
      expect(verificationSpy).not.toHaveBeenCalled();
      expect(enforceSpy).not.toHaveBeenCalled();
    },
  );

  it("passes selected cohorts to storage and rejects unknown groups", async () => {
    const response = await POST(
      request({
        email: "builder@example.com",
        communicationConsent: true,
        groups: ["startup", "business"],
      }),
    );
    expect(response.status).toBe(200);
    expect(submitSpy).toHaveBeenCalledWith(
      expect.objectContaining({ groups: ["startup", "business"] }),
      expect.any(String),
    );
    submitSpy.mockClear();
    const invalid = await POST(
      request({
        email: "builder@example.com",
        communicationConsent: true,
        groups: ["unknown"],
      }),
    );
    expect(invalid.status).toBe(400);
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it("allows a retry when account provisioning fails without activating interest", async () => {
    accountSpy.mockRejectedValueOnce(new Error("Auth unavailable"));
    const input = { email: "builder@example.com", communicationConsent: true };
    const failed = await POST(request(input));
    expect(failed.status).toBe(500);
    expect(submitSpy).not.toHaveBeenCalled();
    expect(verificationSpy).not.toHaveBeenCalled();

    const retried = await POST(request(input));
    expect(retried.status).toBe(200);
    expect(submitSpy).toHaveBeenCalledOnce();
    const body = await retried.json();
    expect(body).not.toHaveProperty("customToken");
    expect(body).not.toHaveProperty("uid");
  });

  it("registers explicitly consented interest without planning details", async () => {
    const response = await POST(
      request({
        email: " Builder@Example.com ",
        communicationConsent: true,
        company: "",
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      success: true,
      planningToken: "planning-receipt",
    });
    expect(submitSpy).toHaveBeenCalledWith(
      {
        email: "builder@example.com",
        communicationConsent: true,
      },
      "open_cohorts_landing",
    );
    expect(accountSpy).toHaveBeenCalledWith("builder@example.com");
    expect(verificationSpy).not.toHaveBeenCalled();
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("saves optional in-person planning details with the continuation receipt", async () => {
    const response = await POST(
      request({
        name: "  Jacob Rhinehart  ",
        email: " Builder@Example.com ",
        participation: "in_person",
        availability: ["tuesday_evening", "thursday_evening"],
        communicationConsent: true,
        planningToken: "planning-receipt-long-enough-for-validation",
        exploration: "  A local research tool  ",
        accessNeeds: "  Clear arrival instructions  ",
      }),
    );

    expect(response.status).toBe(200);
    expect(savePlanningSpy).toHaveBeenCalledWith(
      {
        name: "Jacob Rhinehart",
        email: "builder@example.com",
        participation: "in_person",
        availability: ["tuesday_evening", "thursday_evening"],
        communicationConsent: true,
        exploration: "A local research tool",
        accessNeeds: "Clear arrival instructions",
      },
      "planning-receipt-long-enough-for-validation",
    );
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it("requires explicit communication consent", async () => {
    const response = await POST(
      request({
        name: "Jacob Rhinehart",
        email: "builder@example.com",
        participation: "virtual",
        availability: ["weekday_afternoon"],
        exploration: "Work through a product bottleneck",
        communicationConsent: false,
      }),
    );

    expect(response.status).toBe(400);
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it("rejects cross-origin requests", async () => {
    const response = await POST(
      request(
        { email: "builder@example.com", communicationConsent: true },
        "https://attacker.example",
      ),
    );

    expect(response.status).toBe(403);
    expect(enforceSpy).not.toHaveBeenCalled();
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it("does not let forwarded headers replace the request origin", async () => {
    const forwarded = new Request(
      "https://buffaloprojects.com/api/cohort-interest",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://attacker.example",
          "x-forwarded-host": "attacker.example",
          "x-forwarded-proto": "https",
        },
        body: JSON.stringify({
          email: "builder@example.com",
          communicationConsent: true,
        }),
      },
    );

    expect(isSameOriginCohortInterestRequest(forwarded)).toBe(false);
    const response = await POST(forwarded);
    expect(response.status).toBe(403);
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it("accepts a configured public origin behind a proxy", () => {
    const proxied = new Request("http://internal-proxy/api/cohort-interest", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        "x-forwarded-host": "localhost:3000",
        "x-forwarded-proto": "http",
      },
    });

    expect(isSameOriginCohortInterestRequest(proxied)).toBe(true);
  });

  it("silently accepts a tripped honeypot without writing", async () => {
    const response = await POST(
      request({
        email: "bot@example.com",
        communicationConsent: true,
        company: "Spam Corp",
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      success: true,
      planningToken: expect.any(String),
    });
    expect(enforceSpy).not.toHaveBeenCalled();
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it("does not reveal duplicate status or resend confirmation", async () => {
    submitSpy.mockResolvedValue({
      ok: true,
      id: "ci_opaque",
      email: "builder@example.com",
      isNew: false,
      resubscribed: false,
      verificationRequired: false,
      shouldSendVerification: false,
    });

    const response = await POST(
      request({
        name: "Jacob Rhinehart",
        email: "builder@example.com",
        participation: "in_person",
        availability: ["weekday_morning"],
        exploration: "Work through a product bottleneck",
        communicationConsent: true,
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      success: true,
      planningToken: expect.any(String),
    });
    expect(verificationSpy).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON, arrays, and requests without an Origin", async () => {
    await expect(POST(rawRequest("not-json"))).resolves.toMatchObject({
      status: 400,
    });
    await expect(POST(rawRequest("[]"))).resolves.toMatchObject({
      status: 400,
    });
    await expect(
      POST(
        new Request("http://localhost/api/cohort-interest", {
          method: "POST",
          body: JSON.stringify({
            email: "builder@example.com",
            communicationConsent: true,
          }),
        }),
      ),
    ).resolves.toMatchObject({ status: 403 });
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it("returns the limiter response before touching persistence", async () => {
    const limited = new Response(
      JSON.stringify({ error: "Too many requests" }),
      {
        status: 429,
        headers: { "content-type": "application/json" },
      },
    );
    enforceSpy.mockResolvedValue(limited);

    const response = await POST(
      request({ email: "builder@example.com", communicationConsent: true }),
    );

    expect(response).toBe(limited);
    expect(submitSpy).not.toHaveBeenCalled();
    expect(savePlanningSpy).not.toHaveBeenCalled();
  });

  it("keeps planning failures generic and logs the operational error", async () => {
    savePlanningSpy.mockRejectedValue(new Error("Firestore unavailable"));

    const response = await POST(
      request({
        email: "builder@example.com",
        communicationConsent: true,
        planningToken: "planning-receipt-long-enough-for-validation",
      }),
    );

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Could not save right now",
    });
    expect(loggerErrorSpy).toHaveBeenCalledWith(
      "Failed to save cohort planning",
      expect.any(Error),
    );
  });

  it("keeps registration failures generic and does not send verification", async () => {
    submitSpy.mockRejectedValue(new Error("transaction failed"));

    const response = await POST(
      request({ email: "builder@example.com", communicationConsent: true }),
    );

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Could not save right now",
    });
    expect(verificationSpy).not.toHaveBeenCalled();
  });

  it("does not expose persistence invalidity as a duplicate or success", async () => {
    submitSpy.mockResolvedValue({ ok: false, reason: "invalid_submission" });

    const response = await POST(
      request({ email: "builder@example.com", communicationConsent: true }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid submission",
    });
    expect(verificationSpy).not.toHaveBeenCalled();
  });

  it("does not depend on verification email delivery", async () => {
    verificationSpy.mockRejectedValue(new Error("SMTP unavailable"));

    const response = await POST(
      request({ email: "builder@example.com", communicationConsent: true }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      success: true,
      planningToken: "planning-receipt",
    });
    expect(verificationSpy).not.toHaveBeenCalled();
    expect(loggerWarnSpy).not.toHaveBeenCalled();
  });
});
