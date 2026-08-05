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

vi.mock("@/services/cohortInterestService", () => ({
  submitCohortInterest: submitSpy,
}));

vi.mock("@/services/cohortInterestNotificationService", () => ({
  sendCohortInterestConfirmation: confirmationSpy,
}));

vi.mock("@/utils/logger", () => ({
  logger: { error: vi.fn(), warn: vi.fn() },
}));

import { POST } from "../route";
import { handleCohortInterestPost } from "../handler";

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

  it("maps the legacy building field but still requires explicit consent", async () => {
    const response = await handleCohortInterestPost(
      request({
        email: "builder@example.com",
        communicationConsent: true,
        building: "Tooling for local models",
      }),
      { source: "legacy_waitlist_endpoint", acceptLegacyBuilding: true },
    );

    expect(response.status).toBe(200);
    expect(submitSpy).toHaveBeenCalledWith(
      {
        email: "builder@example.com",
        communicationConsent: true,
        exploration: "Tooling for local models",
      },
      "legacy_waitlist_endpoint",
    );
  });
});
