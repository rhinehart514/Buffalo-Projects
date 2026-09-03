// oxlint-disable anti-slop/no-module-mocking -- SAFETY: This route contract test isolates management authentication and Space repository/capability boundaries while exercising request-state mutation mapping.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifySubject, decideMock } = vi.hoisted(() => ({
  verifySubject: vi.fn(),
  decideMock: vi.fn(),
}));

vi.mock("@/lib/networkAuth", () => ({
  verifyNetworkSubject: verifySubject,
}));
vi.mock("@/spaces/capabilities", () => ({
  decideSpaceUseRequest: decideMock,
}));

const record = {
  schemaVersion: 1,
  id: "space:studio",
  slug: "studio",
  displayName: "Studio",
  placeId: "place:studio",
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

const grant = {
  schemaVersion: 1,
  id: "grant:manager",
  spaceId: "space:studio",
  subjectId: "person-1",
  subjectKind: "person",
  role: "manager",
  status: "active",
  issuedBy: {
    kind: "organization",
    id: "organization:operator",
    label: "Operator",
  },
  createdAt: "2026-09-01T00:00:00.000Z",
  updatedAt: "2026-09-01T00:00:00.000Z",
  expiresAt: null,
} as const;

const repository = {
  get: vi.fn().mockResolvedValue(record),
  getBySlug: vi.fn().mockResolvedValue(null),
  listGrants: vi.fn().mockResolvedValue([grant]),
};

vi.mock("@/spaces/repository", () => ({
  createSpaceRepository: vi.fn(() => repository),
}));

import { PATCH } from "./route";

function params() {
  return {
    params: Promise.resolve({
      spaceId: "space:studio",
      requestId: "request-1",
    }),
  };
}

function request(body: unknown) {
  return new Request(
    "https://buffaloprojects.com/api/manage/spaces/space:studio/requests/request-1",
    {
      method: "PATCH",
      headers: {
        Authorization: "Bearer token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
  );
}

describe("Space request decision concurrency", () => {
  beforeEach(() => {
    verifySubject.mockReset();
    decideMock.mockReset();
    repository.get.mockResolvedValue(record);
    verifySubject.mockResolvedValue({
      uid: "person-1",
      email: "operator@example.com",
      emailVerified: true,
    });
    decideMock.mockResolvedValue({
      id: "request-1",
      spaceId: "space:studio",
      status: "accepted",
    });
  });

  it("requires the request updatedAt precondition in addition to the Space revision", async () => {
    const response = await PATCH(
      request({
        expectedRevision: 2,
        reason: "review request",
        status: "accepted",
      }),
      params(),
    );

    expect(response.status).toBe(400);
    expect(decideMock).not.toHaveBeenCalled();
  });

  it("passes both truthful preconditions to the capability", async () => {
    const response = await PATCH(
      request({
        expectedRevision: 2,
        expectedRequestUpdatedAt: "2026-09-01T00:00:00.000Z",
        reason: "review request",
        status: "accepted",
      }),
      params(),
    );

    expect(response.status).toBe(200);
    const [, , , context] = decideMock.mock.calls[0]!;
    expect(context.expectedRequestUpdatedAt).toBe("2026-09-01T00:00:00.000Z");
    expect(context.expectedRevision).toBeUndefined();
  });

  it("rejects a stale Space revision before touching the request", async () => {
    repository.get.mockResolvedValue({ ...record, revision: 3 });
    const response = await PATCH(
      request({
        expectedRevision: 2,
        expectedRequestUpdatedAt: "2026-09-01T00:00:00.000Z",
        reason: "review request",
        status: "accepted",
      }),
      params(),
    );

    expect(response.status).toBe(409);
    expect(decideMock).not.toHaveBeenCalled();
  });
});
