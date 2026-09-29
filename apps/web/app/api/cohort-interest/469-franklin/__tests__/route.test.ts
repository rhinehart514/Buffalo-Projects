import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { loggerErrorSpy, submitSpy, verificationSpy } = vi.hoisted(() => ({
  loggerErrorSpy: vi.fn(),
  submitSpy: vi.fn(),
  verificationSpy: vi.fn().mockResolvedValue({ sent: true }),
}));

vi.mock("@/incubator/interest", () => ({
  saveCohortInterestPlanning: vi.fn(),
  submitCohortInterest: submitSpy,
}));

vi.mock("@/incubator/interestEmail", () => ({
  sendCohortInterestVerification: verificationSpy,
}));

vi.mock("@/utils/logger", () => ({
  logger: { error: loggerErrorSpy, warn: vi.fn() },
}));

import { POST } from "../route";

const SECRET = "test-469-secret";

function request(body: unknown, authorization = `Bearer ${SECRET}`): Request {
  return new Request("http://localhost/api/cohort-interest/469-franklin", {
    method: "POST",
    headers: { "content-type": "application/json", authorization },
    body: JSON.stringify(body),
  });
}

describe("POST /api/cohort-interest/469-franklin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("COHORT_INTEREST_469_FRANKLIN_SECRET", SECRET);
    vi.stubEnv("COHORT_INTEREST_ENABLED", undefined);
    submitSpy.mockResolvedValue({
      ok: true,
      id: "ci_test",
      email: "person@example.com",
      planningToken: "receipt",
      shouldSendVerification: true,
    });
    verificationSpy.mockResolvedValue({ sent: true });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("registers consented sign-ups from 469 Franklin and sends the confirmation", async () => {
    const response = await POST(
      request({
        email: " Person@Example.com ",
        name: "Pat Person",
        communicationConsent: true,
      }),
    );

    expect(response.status).toBe(200);
    expect(submitSpy).toHaveBeenCalledWith(
      {
        email: "person@example.com",
        name: "Pat Person",
        communicationConsent: true,
      },
      "469_franklin",
    );
    expect(verificationSpy).toHaveBeenCalledWith({
      id: "ci_test",
      email: "person@example.com",
    });
  });

  it("rejects requests without the shared secret before reading them", async () => {
    for (const authorization of ["", "Bearer wrong-secret", SECRET]) {
      const response = await POST(
        request(
          { email: "person@example.com", communicationConsent: true },
          authorization,
        ),
      );
      expect(response.status).toBe(401);
    }
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it("rejects every request when no secret is configured", async () => {
    vi.stubEnv("COHORT_INTEREST_469_FRANKLIN_SECRET", "");
    const response = await POST(
      request(
        { email: "person@example.com", communicationConsent: true },
        "Bearer ",
      ),
    );

    expect(response.status).toBe(401);
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it("requires explicit communication consent", async () => {
    const response = await POST(request({ email: "person@example.com" }));

    expect(response.status).toBe(400);
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it("keeps names within the stored length", async () => {
    await POST(
      request({
        email: "person@example.com",
        name: "N".repeat(200),
        communicationConsent: true,
      }),
    );

    expect(submitSpy.mock.calls[0]?.[0].name).toHaveLength(100);
  });

  it("reports a failed confirmation email so 469 Franklin can log it", async () => {
    verificationSpy.mockResolvedValue({ sent: false, error: "smtp_down" });
    const response = await POST(
      request({ email: "person@example.com", communicationConsent: true }),
    );

    expect(response.status).toBe(503);
  });

  it("honors the cohort interest switch", async () => {
    vi.stubEnv("COHORT_INTEREST_ENABLED", "false");
    const response = await POST(
      request({ email: "person@example.com", communicationConsent: true }),
    );

    expect(response.status).toBe(503);
    expect(submitSpy).not.toHaveBeenCalled();
  });
});
