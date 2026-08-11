import { beforeEach, describe, expect, it, vi } from "vitest";

const { enforceSpy, submitSpy } = vi.hoisted(() => ({
  enforceSpy: vi.fn().mockResolvedValue(null),
  submitSpy: vi.fn(),
}));

vi.mock("@/lib/rateLimit", () => ({
  enforce: enforceSpy,
  ipIdentifier: () => "ip:test",
}));

vi.mock("@/services/businessHiringBetaService", () => ({
  submitBusinessHiringBetaInterest: submitSpy,
}));

vi.mock("@/utils/logger", () => ({
  logger: { error: vi.fn() },
}));

import { POST } from "../route";

function request(
  body: Record<string, unknown>,
  origin = "http://localhost",
): Request {
  return new Request("http://localhost/api/discover/org/signup", {
    method: "POST",
    headers: { "content-type": "application/json", origin },
    body: JSON.stringify(body),
  });
}

const validSubmission = {
  contactName: "Jacob Rhinehart",
  email: "jacob@example.com",
  businessName: "Buffalo Works",
  website: "https://example.com",
  roleTitle: "Operations lead",
  roleOutcome: "Build a dependable weekly customer delivery operation.",
  hiringTiming: "hiring_now",
  communicationConsent: true,
};

describe("POST /api/discover/org/signup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    enforceSpy.mockResolvedValue(null);
    submitSpy.mockResolvedValue({ ok: true, id: "bh_opaque", isNew: true });
  });

  it("saves a real role request without creating MCP access", async () => {
    const response = await POST(
      request({
        ...validSubmission,
        contactName: "  Jacob Rhinehart  ",
        email: " JACOB@EXAMPLE.COM ",
        roleOutcome:
          "  Build a dependable weekly customer delivery operation.  ",
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ success: true });
    expect(submitSpy).toHaveBeenCalledWith({
      ...validSubmission,
      email: "jacob@example.com",
    });
    expect(enforceSpy).toHaveBeenCalledWith(
      "api.business-hiring-beta-public",
      "ip:test",
    );
  });

  it("requires explicit consent and a role outcome", async () => {
    const response = await POST(
      request({
        ...validSubmission,
        roleOutcome: "",
        communicationConsent: false,
      }),
    );

    expect(response.status).toBe(400);
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it("rejects cross-origin requests", async () => {
    const response = await POST(
      request(validSubmission, "https://attacker.example"),
    );

    expect(response.status).toBe(403);
    expect(enforceSpy).not.toHaveBeenCalled();
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it("silently accepts a tripped honeypot without writing", async () => {
    const response = await POST(
      request({ ...validSubmission, faxNumber: "716-555-0100" }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ success: true });
    expect(enforceSpy).not.toHaveBeenCalled();
    expect(submitSpy).not.toHaveBeenCalled();
  });
});
