// oxlint-disable anti-slop/no-module-mocking -- SAFETY: This route contract test isolates network authentication and Space repository/capability boundaries while exercising the public request handler.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifySubject, requestSpaceUseMock } = vi.hoisted(() => ({
  verifySubject: vi.fn(),
  requestSpaceUseMock: vi.fn(),
}));

vi.mock("@/lib/http/networkAuth", () => ({
  verifyNetworkSubject: verifySubject,
}));
vi.mock("@/spaces/capabilities", () => ({
  requestSpaceUse: requestSpaceUseMock,
}));

const record = {
  schemaVersion: 1,
  id: "space:active",
  slug: "active",
  displayName: "Active Space",
  placeId: "place:active",
  lifecycle: "active",
  operatorOrganizationIds: ["organization:operator"],
  authoredDescription: "A place to work.",
  canonicalWebsite: null,
  publicAccessSummary: "Request access.",
  publicCapabilities: [],
  publicAvailability: null,
  cohortRequests: "open",
  allowedEmbedOrigins: [],
  createdAt: "2026-09-01T00:00:00.000Z",
  updatedAt: "2026-09-01T00:00:00.000Z",
  revision: 2,
} as const;

const repository = {
  get: vi.fn().mockResolvedValue(null),
  getBySlug: vi.fn().mockResolvedValue(record),
};

vi.mock("@/spaces/repository", () => ({
  createSpaceRepository: vi.fn(() => repository),
}));

import { POST } from "./route";

function params() {
  return { params: Promise.resolve({ idOrSlug: "active" }) };
}

function request(body: unknown) {
  return new Request("https://buffaloprojects.com/api/spaces/active/requests", {
    method: "POST",
    headers: {
      Authorization: "Bearer token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/spaces/[idOrSlug]/requests", () => {
  beforeEach(() => {
    verifySubject.mockReset();
    requestSpaceUseMock.mockReset();
    verifySubject.mockResolvedValue({
      uid: "person-1",
      email: "person@example.com",
      emailVerified: true,
    });
    requestSpaceUseMock.mockImplementation(
      async (spaceRequest) => spaceRequest,
    );
  });

  it("requires authentication before reading or accepting a request", async () => {
    verifySubject.mockResolvedValue(null);
    const response = await POST(
      request({
        requestedStartsAt: "2030-01-01T10:00:00.000Z",
        requestedEndsAt: "2030-01-01T11:00:00.000Z",
        approximateGroupSize: 3,
        purposeSummary: "Build together",
        contact: "person@example.com",
      }),
      params(),
    );

    expect(response.status).toBe(401);
    expect(requestSpaceUseMock).not.toHaveBeenCalled();
  });

  it("refuses a Space request from an unverified email", async () => {
    verifySubject.mockResolvedValue({
      uid: "person-1",
      email: "person@example.com",
      emailVerified: false,
    });
    const response = await POST(
      request({
        requestedStartsAt: "2030-01-01T10:00:00.000Z",
        requestedEndsAt: "2030-01-01T11:00:00.000Z",
        approximateGroupSize: 3,
        purposeSummary: "Build together",
        contact: "person@example.com",
      }),
      params(),
    );

    expect(response.status).toBe(403);
    expect(requestSpaceUseMock).not.toHaveBeenCalled();
  });

  it("rejects body attempts to choose a different requester", async () => {
    const response = await POST(
      request({
        requestedStartsAt: "2030-01-01T10:00:00.000Z",
        requestedEndsAt: "2030-01-01T11:00:00.000Z",
        approximateGroupSize: 3,
        purposeSummary: "Build together",
        contact: "person@example.com",
        requesterId: "person-2",
      }),
      params(),
    );

    expect(response.status).toBe(400);
    expect(requestSpaceUseMock).not.toHaveBeenCalled();
  });

  it("constructs a privacy-minimized request for the authenticated subject", async () => {
    const response = await POST(
      request({
        requestedStartsAt: "2030-01-01T10:00:00.000Z",
        requestedEndsAt: "2030-01-01T11:00:00.000Z",
        approximateGroupSize: 3,
        purposeSummary: "Build together",
        accessNeeds: null,
        equipmentNeeds: "Whiteboard",
        contact: "person@example.com",
      }),
      params(),
    );

    expect(response.status).toBe(201);
    const [submitted] = requestSpaceUseMock.mock.calls[0]!;
    expect(submitted).toMatchObject({
      spaceId: "space:active",
      requesterId: "person-1",
      requesterKind: "person",
      approximateGroupSize: 3,
      purposeSummary: "Build together",
      equipmentNeeds: "Whiteboard",
      status: "requested",
    });
    expect(submitted).not.toHaveProperty("cohortId");
    expect(submitted).not.toHaveProperty("meetingUrl");
    const payload = await response.json();
    expect(payload.request).not.toHaveProperty("requesterId");
  });
});
