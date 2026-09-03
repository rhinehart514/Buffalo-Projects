import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifySubject, updateSpaceMock } = vi.hoisted(() => ({
  verifySubject: vi.fn(),
  updateSpaceMock: vi.fn(),
}));

vi.mock("@/lib/networkAuth", () => ({
  verifyNetworkSubject: verifySubject,
}));
vi.mock("@/spaces/capabilities", () => ({
  updateSpace: updateSpaceMock,
}));

const space = {
  schemaVersion: 1,
  id: "space:studio",
  slug: "studio",
  displayName: "Studio",
  placeId: "place:studio",
  lifecycle: "draft",
  operatorOrganizationIds: ["organization:operator"],
  authoredDescription: null,
  canonicalWebsite: null,
  publicAccessSummary: null,
  publicCapabilities: [],
  publicAvailability: null,
  cohortRequests: "invited",
  allowedEmbedOrigins: [],
  createdAt: "2026-09-01T00:00:00.000Z",
  updatedAt: "2026-09-01T00:00:00.000Z",
  revision: 2,
} as const;

const grant = {
  schemaVersion: 1,
  id: "grant:studio-manager",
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
  get: vi.fn().mockResolvedValue(space),
  getBySlug: vi.fn().mockResolvedValue(null),
  listGrants: vi.fn().mockResolvedValue([grant]),
};

vi.mock("@/spaces/repository", () => ({
  createSpaceRepository: vi.fn(() => repository),
}));

import { GET, PATCH } from "../route";

function context() {
  return { params: Promise.resolve({ spaceId: "space:studio" }) };
}

describe("management Space route", () => {
  beforeEach(() => {
    verifySubject.mockReset();
    updateSpaceMock.mockReset();
    verifySubject.mockResolvedValue({
      uid: "person-1",
      email: "operator@example.com",
      emailVerified: true,
    });
    updateSpaceMock.mockResolvedValue({
      ...space,
      displayName: "The Studio",
      revision: 3,
    });
  });

  it("requires Firebase subject authentication", async () => {
    verifySubject.mockResolvedValue(null);
    const response = await GET(
      new Request("https://buffaloprojects.com/api/manage/spaces/space:studio"),
      context(),
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
  });

  it("returns the authorized record without returning grants", async () => {
    const response = await GET(
      new Request(
        "https://buffaloprojects.com/api/manage/spaces/space:studio",
        {
          headers: { Authorization: "Bearer token" },
        },
      ),
      context(),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.space.id).toBe("space:studio");
    expect(body.role).toBe("manager");
    expect(body.grants).toBeUndefined();
  });

  it("rejects unknown update fields before invoking the capability", async () => {
    const response = await PATCH(
      new Request(
        "https://buffaloprojects.com/api/manage/spaces/space:studio",
        {
          method: "PATCH",
          headers: {
            Authorization: "Bearer token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            expectedRevision: 2,
            reason: "update authored name",
            displayName: "The Studio",
            subjectId: "person-2",
          }),
        },
      ),
      context(),
    );

    expect(response.status).toBe(400);
    expect(updateSpaceMock).not.toHaveBeenCalled();
  });

  it("adds server-owned authorship and preserves the optimistic revision", async () => {
    const response = await PATCH(
      new Request(
        "https://buffaloprojects.com/api/manage/spaces/space:studio",
        {
          method: "PATCH",
          headers: {
            Authorization: "Bearer token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            expectedRevision: 2,
            reason: "update authored name",
            displayName: "The Studio",
          }),
        },
      ),
      context(),
    );

    expect(response.status).toBe(200);
    const [, patch, command] = updateSpaceMock.mock.calls[0]!;
    expect(command.expectedRevision).toBe(2);
    expect(command.actor).toEqual({
      kind: "person",
      id: "person-1",
      label: "operator@example.com",
    });
    expect(patch.fieldAttributions).toEqual([
      expect.objectContaining({
        field: "displayName",
        author: {
          kind: "person",
          id: "person-1",
          label: "operator@example.com",
        },
      }),
    ]);
  });
});
