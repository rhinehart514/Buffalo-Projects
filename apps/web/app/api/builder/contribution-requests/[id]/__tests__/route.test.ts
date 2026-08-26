// oxlint-disable anti-slop/no-module-mocking -- request transition tests isolate auth and attribution persistence boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyAuth, updateContributionRequest, loggerError } = vi.hoisted(() => ({
  verifyAuth: vi.fn(),
  updateContributionRequest: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ verifyAuth }));
vi.mock("@/services/contributionAttributionService", () => ({ updateContributionRequest }));
vi.mock("@/utils/logger", () => ({ logger: { error: loggerError } }));

import { PATCH } from "../route";

const params = { params: Promise.resolve({ id: "request-1" }) };

type RevokeBody = { status?: string | number; declinedReason?: string | number };

function requestRaw(body: string): Request {
  return new Request("https://buffaloprojects.com/api/builder/contribution-requests/request-1", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body,
  });
}

function request(body: RevokeBody): Request {
  return requestRaw(JSON.stringify(body));
}

describe("PATCH /api/builder/contribution-requests/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyAuth.mockResolvedValue({ uid: "builder-1" });
    updateContributionRequest.mockResolvedValue(undefined);
  });

  it("requires authentication before allowing a requester transition", async () => {
    verifyAuth.mockResolvedValueOnce(null);
    const response = await PATCH(request({ status: "revoked" }), params);

    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(updateContributionRequest).not.toHaveBeenCalled();
  });

  it("accepts only the requester revocation transition and validates stored input", async () => {
    expect((await PATCH(requestRaw("not-json"), params)).status).toBe(400);
    expect((await PATCH(request({}), params)).status).toBe(400);
    expect((await PATCH(request({ status: "declined" }), params)).status).toBe(400);
    expect((await PATCH(request({ status: "revoked", declinedReason: 42 }), params)).status).toBe(400);
    expect(updateContributionRequest).not.toHaveBeenCalled();
  });

  it("revokes only the authenticated requester's contribution request", async () => {
    const response = await PATCH(
      request({ status: "revoked", declinedReason: "No longer relevant" }),
      params,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ ok: true });
    expect(updateContributionRequest).toHaveBeenCalledWith("builder-1", "request-1", {
      status: "revoked",
      declinedReason: "No longer relevant",
    });
  });

  it("maps requester ownership and database failures to a safe response", async () => {
    updateContributionRequest.mockRejectedValueOnce(new Error("request belongs to another builder"));
    const unauthorizedOwner = await PATCH(request({ status: "revoked" }), params);
    expect(unauthorizedOwner.status).toBe(500);
    expect(await unauthorizedOwner.json()).toEqual({ error: "Could not update contribution request." });

    updateContributionRequest.mockRejectedValueOnce(new Error("Firestore unavailable"));
    const failed = await PATCH(request({ status: "revoked" }), params);
    expect(failed.status).toBe(500);
    const body = await failed.json();
    expect(JSON.stringify(body)).not.toContain("Firestore");
    expect(loggerError).toHaveBeenCalled();
  });
});
