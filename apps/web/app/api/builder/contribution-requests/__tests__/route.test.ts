// oxlint-disable anti-slop/no-module-mocking -- contribution route tests isolate auth and attribution persistence boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  verifyAuth,
  createContributionRequest,
  getContributionRequestsForRequester,
  loggerError,
} = vi.hoisted(() => ({
  verifyAuth: vi.fn(),
  createContributionRequest: vi.fn(),
  getContributionRequestsForRequester: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ verifyAuth }));
vi.mock("@/services/contributionAttributionService", () => ({
  createContributionRequest,
  getContributionRequestsForRequester,
}));
vi.mock("@/utils/logger", () => ({ logger: { error: loggerError } }));

import { GET, POST } from "../route";

type ContributionBody = {
  externalProjectRefId?: string | number;
  workEntryIds?: string[] | number[];
  ownerEmail?: string | number;
  ownerName?: string | number;
};

function requestRaw(method: "GET" | "POST", body?: string): Request {
  const init: RequestInit = { method };
  if (body !== undefined) {
    init.headers = { "content-type": "application/json" };
    init.body = body;
  }
  return new Request("https://buffaloprojects.com/api/builder/contribution-requests", init);
}

function request(body: ContributionBody): Request {
  return requestRaw("POST", JSON.stringify(body));
}

const contributionRequest = {
  id: "request-1",
  requesterId: "builder-1",
  externalProjectRefId: "external-1",
  workEntryIds: ["entry-1"],
  ownerEmail: "owner@example.com",
  status: "owner_requested",
};

describe("/api/builder/contribution-requests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyAuth.mockResolvedValue({ uid: "builder-1" });
    getContributionRequestsForRequester.mockResolvedValue([contributionRequest]);
    createContributionRequest.mockResolvedValue({
      request: contributionRequest,
      token: "claim-token",
    });
  });

  it("requires authentication and scopes reads to the requester", async () => {
    verifyAuth.mockResolvedValueOnce(null);
    const unauthorized = await GET(requestRaw("GET"));
    expect(unauthorized.status).toBe(401);
    expect(unauthorized.headers.get("cache-control")).toBe("private, no-store");
    expect(getContributionRequestsForRequester).not.toHaveBeenCalled();

    const response = await GET(requestRaw("GET"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ contributionRequests: [contributionRequest] });
    expect(getContributionRequestsForRequester).toHaveBeenCalledWith("builder-1");
  });

  it("returns safe errors when request listing fails", async () => {
    getContributionRequestsForRequester.mockRejectedValueOnce(new Error("Firestore unavailable"));
    const response = await GET(requestRaw("GET"));

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({ error: "Could not load contribution requests." });
    expect(JSON.stringify(body)).not.toContain("Firestore");
    expect(loggerError).toHaveBeenCalled();
  });

  it("validates malformed create input before creating an owner request", async () => {
    expect((await POST(requestRaw("POST", "not-json"))).status).toBe(400);
    expect((await POST(request({ externalProjectRefId: 42, ownerEmail: "owner@example.com" }))).status).toBe(400);
    expect((await POST(request({ externalProjectRefId: "external-1", ownerEmail: 42 }))).status).toBe(400);
    expect((await POST(request({ externalProjectRefId: "external-1", ownerEmail: "owner@example.com", workEntryIds: [42] }))).status).toBe(400);
    expect(createContributionRequest).not.toHaveBeenCalled();
  });

  it("creates a bounded owner request and never returns the raw claim token", async () => {
    const workEntryIds = Array.from({ length: 25 }, (_, index) => `entry-${index}`);
    const response = await POST(
      request({
        externalProjectRefId: " external-1 ",
        ownerEmail: " owner@example.com ",
        ownerName: "Owner",
        workEntryIds,
      }),
    );

    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const body = await response.json();
    expect(body).toEqual({
      contributionRequest,
      claimUrl: "/invite/claim-token",
    });
    expect(JSON.stringify(body)).not.toContain("tokenHash");
    expect(createContributionRequest).toHaveBeenCalledWith("builder-1", {
      externalProjectRefId: "external-1",
      ownerEmail: "owner@example.com",
      ownerName: "Owner",
      workEntryIds: workEntryIds.slice(0, 20),
    });
  });

  it("surfaces idempotent service results and hides persistence failures", async () => {
    createContributionRequest.mockResolvedValueOnce({
      request: { ...contributionRequest, id: "existing-request" },
      token: "existing-token",
    });
    const duplicate = await POST(
      request({ externalProjectRefId: "external-1", ownerEmail: "owner@example.com" }),
    );
    expect(duplicate.status).toBe(201);
    expect((await duplicate.json()).contributionRequest.id).toBe("existing-request");

    createContributionRequest.mockRejectedValueOnce(new Error("Firestore unavailable"));
    const failed = await POST(
      request({ externalProjectRefId: "missing", ownerEmail: "owner@example.com" }),
    );
    expect(failed.status).toBe(500);
    expect(await failed.json()).toEqual({ error: "Could not create contribution request." });
  });
});
