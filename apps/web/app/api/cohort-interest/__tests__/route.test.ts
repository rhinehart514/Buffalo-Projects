import { beforeEach, describe, expect, it, vi } from "vitest";

const { enforceSpy, submitSpy, confirmationSpy } = vi.hoisted(() => ({
  enforceSpy: vi.fn().mockResolvedValue(null),
  submitSpy: vi.fn(),
  confirmationSpy: vi.fn().mockResolvedValue({ sent: true }),
}));

vi.mock("@/lib/rateLimit", () => ({
  enforce: enforceSpy,
  ipIdentifier: () => "ip:test",
}));

vi.mock("@/incubator/interest", () => ({
  submitCohortInterest: submitSpy,
}));

vi.mock("@/incubator/interestEmail", () => ({
  sendCohortInterestConfirmation: confirmationSpy,
}));

vi.mock("@/utils/logger", () => ({
  logger: { error: vi.fn(), warn: vi.fn() },
}));

import { isSameOriginCohortInterestRequest } from "../handler";
import { POST } from "../route";

function request(
  body: Record<string, unknown>,
  origin = "http://localhost",
): Request {
  return new Request("http://localhost/api/cohort-interest", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin,
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/cohort-interest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    enforceSpy.mockResolvedValue(null);
    submitSpy.mockResolvedValue({
      ok: true,
      id: "ci_opaque",
      email: "builder@example.com",
      isNew: true,
      resubscribed: false,
    });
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
    await expect(response.json()).resolves.toEqual({ success: true });
    expect(submitSpy).toHaveBeenCalledWith(
      {
        email: "builder@example.com",
        communicationConsent: true,
      },
      "open_cohorts_landing",
    );
    expect(confirmationSpy).toHaveBeenCalledWith({
      id: "ci_opaque",
      email: "builder@example.com",
      resubscribed: false,
    });
  });

  it("saves optional in-person planning details after registration", async () => {
    const response = await POST(
      request({
        name: "  Jacob Rhinehart  ",
        email: " Builder@Example.com ",
        participation: "in_person",
        availability: ["tuesday_evening", "thursday_evening"],
        communicationConsent: true,
        exploration: "  A local research tool  ",
        accessNeeds: "  Clear arrival instructions  ",
      }),
    );

    expect(response.status).toBe(200);
    expect(submitSpy).toHaveBeenCalledWith(
      {
        name: "Jacob Rhinehart",
        email: "builder@example.com",
        participation: "in_person",
        availability: ["tuesday_evening", "thursday_evening"],
        communicationConsent: true,
        exploration: "A local research tool",
        accessNeeds: "Clear arrival instructions",
      },
      "open_cohorts_landing",
    );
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
    await expect(response.json()).resolves.toEqual({ success: true });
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
    await expect(response.json()).resolves.toEqual({ success: true });
    expect(confirmationSpy).not.toHaveBeenCalled();
  });
});
