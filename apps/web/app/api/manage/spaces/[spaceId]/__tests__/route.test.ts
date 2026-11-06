// oxlint-disable anti-slop/no-module-mocking -- SAFETY: This route contract test isolates management authentication and Space repository/capability boundaries while exercising resource authorization and mapping.
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "@/organizations/testFixtures";
import { listManagedResources } from "@/publicData/networkManagementService";
import { spaceRecordFixture } from "@/spaces/testFixtures";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const { verifySubject, updateSpaceMock, organizationRepository } = vi.hoisted(
  () => ({
    verifySubject: vi.fn(),
    updateSpaceMock: vi.fn(),
    organizationRepository: {
      get: vi.fn(),
      getBySlug: vi.fn(),
      listGrants: vi.fn(),
    },
  }),
);

vi.mock("@/lib/http/networkAuth", () => ({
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

const organizationGrant = {
  schemaVersion: 1,
  id: "organization-grant:steward",
  organizationId: "organization:operator",
  subjectId: "person-1",
  subjectKind: "person",
  role: "steward",
  status: "active",
  effectiveAt: "2026-09-01T00:00:00.000Z",
  expiresAt: null,
  revokedAt: null,
  createdAt: "2026-09-01T00:00:00.000Z",
  updatedAt: "2026-09-01T00:00:00.000Z",
} as const;

const repository = {
  get: vi.fn().mockResolvedValue(space),
  getBySlug: vi.fn().mockResolvedValue(null),
  listGrants: vi.fn().mockResolvedValue([grant]),
  update: vi.fn(),
  saveGrant: vi.fn(),
};

vi.mock("@/spaces/repository", () => ({
  createSpaceRepository: vi.fn(() => repository),
}));
vi.mock("@/organizations/repository", () => ({
  createOrganizationRepository: vi.fn(() => organizationRepository),
  OrganizationRepositoryError: class OrganizationRepositoryError extends Error {},
}));
vi.mock("@/organizations/capabilities", () => ({}));

import { GET, PATCH } from "../route";
import { POST as acceptOperator } from "../operator-acceptance/route";
import { GET as previewSpace } from "../preview/route";

function context() {
  return { params: Promise.resolve({ spaceId: "space:studio" }) };
}

describe("management Space route", () => {
  beforeEach(() => {
    verifySubject.mockReset();
    updateSpaceMock.mockReset();
    repository.get.mockReset();
    repository.getBySlug.mockReset();
    repository.listGrants.mockReset();
    repository.update.mockReset();
    repository.saveGrant.mockReset();
    organizationRepository.get.mockReset();
    organizationRepository.getBySlug.mockReset();
    organizationRepository.listGrants.mockReset();
    verifySubject.mockResolvedValue({
      uid: "person-1",
      email: "operator@example.com",
      emailVerified: true,
    });
    repository.get.mockResolvedValue(space);
    repository.getBySlug.mockResolvedValue(null);
    repository.listGrants.mockResolvedValue([grant]);
    repository.update.mockImplementation((_spaceId, patch) =>
      Promise.resolve({ ...space, ...patch, revision: 3 }),
    );
    repository.saveGrant.mockImplementation((savedGrant) =>
      Promise.resolve(savedGrant),
    );
    organizationRepository.get.mockResolvedValue({
      id: "organization:operator",
      displayName: "Operator",
      lifecycle: "active",
      identityState: "reviewed",
      stewardship: "stewarded",
    });
    organizationRepository.getBySlug.mockResolvedValue(null);
    organizationRepository.listGrants.mockResolvedValue([organizationGrant]);
    updateSpaceMock.mockResolvedValue({
      ...space,
      displayName: "The Studio",
      revision: 3,
    });
  });

  it("keeps saved preview private and denies an ungranted reader", async () => {
    verifySubject.mockResolvedValueOnce(null);
    const anonymous = await previewSpace(
      new Request(
        "https://example.com/api/manage/spaces/space%3Astudio/preview",
      ),
      context(),
    );
    expect(anonymous.status).toBe(401);
    expect(anonymous.headers.get("cache-control")).toBe("private, no-store");

    repository.listGrants.mockResolvedValueOnce([]);
    const ungranted = await previewSpace(
      new Request(
        "https://example.com/api/manage/spaces/space%3Astudio/preview",
      ),
      context(),
    );
    expect(ungranted.status).toBe(404);
    expect(await ungranted.json()).toEqual({ error: "Space not found" });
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

  it("revokes an organization-issued Space grant when its steward leaves", async () => {
    organizationRepository.listGrants.mockResolvedValue([]);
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
            reason: "attempt after removal",
            displayName: "Changed",
          }),
        },
      ),
      context(),
    );
    expect(response.status).toBe(404);
    expect(updateSpaceMock).not.toHaveBeenCalled();
  });

  it("returns the private projection but rejects edits for a service role", async () => {
    repository.listGrants.mockResolvedValue([
      { ...grant, id: "grant:studio-reader", role: "service" },
    ]);

    const readResponse = await GET(
      new Request(
        "https://buffaloprojects.com/api/manage/spaces/space:studio",
        { headers: { Authorization: "Bearer token" } },
      ),
      context(),
    );
    const editResponse = await PATCH(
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
            reason: "attempted service edit",
            displayName: "Changed",
          }),
        },
      ),
      context(),
    );

    expect(readResponse.status).toBe(200);
    expect(await readResponse.json()).toMatchObject({
      space: { id: "space:studio", displayName: "Studio" },
      role: "service",
    });
    expect(editResponse.status).toBe(404);
    expect(updateSpaceMock).not.toHaveBeenCalled();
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

  it("records operator acceptance only for a current Organization steward", async () => {
    repository.listGrants.mockResolvedValue([]);
    const response = await acceptOperator(
      new Request(
        "https://buffaloprojects.com/api/manage/spaces/space:studio/operator-acceptance",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            expectedRevision: 2,
            reason: "Operator steward confirmed the relationship",
          }),
        },
      ),
      context(),
    );

    expect(response.status).toBe(200);
    const [, patch, command] = repository.update.mock.calls[0]!;
    expect(patch.operatorAcceptances).toEqual([
      expect.objectContaining({
        organizationId: "organization:operator",
        acceptedBy: {
          kind: "person",
          id: "person-1",
          label: "operator@example.com",
        },
      }),
    ]);
    expect(command).toMatchObject({
      expectedRevision: 2,
    });
    expect(repository.saveGrant).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "grant:operator-manager:organization:operator:person-1",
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
      }),
    );
  });

  it("repairs a missing manager grant after acceptance without repeating the Space write", async () => {
    repository.get.mockResolvedValue({
      ...space,
      operatorAcceptances: [
        {
          organizationId: "organization:operator",
          acceptedBy: {
            kind: "person",
            id: "person-1",
            label: "operator@example.com",
          },
          acceptedAt: "2026-09-03T12:00:00.000Z",
        },
      ],
      revision: 3,
    });
    repository.listGrants.mockResolvedValue([]);

    const response = await acceptOperator(
      new Request(
        "https://buffaloprojects.com/api/manage/spaces/space:studio/operator-acceptance",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            expectedRevision: 2,
            reason: "Retry an interrupted operator confirmation",
          }),
        },
      ),
      context(),
    );

    expect(response.status).toBe(200);
    expect(repository.update).not.toHaveBeenCalled();
    expect(repository.saveGrant).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "grant:operator-manager:organization:operator:person-1",
        role: "manager",
      }),
    );
  });

  it("lets a proven operator steward discover, accept, and then manage the draft", async () => {
    const fixture = createFirestoreFixture();
    const organization = organizationRecordFixture({
      id: "organization:operator",
      displayName: "Operator",
    });
    const operatorGrant = organizationGrantFixture({
      id: "organization-grant:steward",
      organizationId: organization.id,
      subjectId: "person-1",
      role: "steward",
    });
    const draft = spaceRecordFixture({
      ...space,
      operatorAcceptances: [],
    });
    fixture.seed(`organizationsV2/${organization.id}`, organization);
    fixture.seed(
      `organizationsV2/${organization.id}/grants/${operatorGrant.id}`,
      operatorGrant,
    );
    fixture.seed(`spacesV2/${draft.id}`, draft);

    const discovered = await listManagedResources("person-1", {
      db: fixture.db,
    });
    expect(discovered).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: draft.id,
          role: "operator steward",
          permissions: ["read-proposed", "confirm-operator"],
        }),
      ]),
    );

    repository.listGrants.mockResolvedValue([]);
    const acceptanceResponse = await acceptOperator(
      new Request(
        "https://buffaloprojects.com/api/manage/spaces/space:studio/operator-acceptance",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            expectedRevision: 2,
            reason: "Operator steward confirmed the relationship",
          }),
        },
      ),
      context(),
    );
    expect(acceptanceResponse.status).toBe(200);

    const savedGrant = repository.saveGrant.mock.calls[0]?.[0];
    expect(savedGrant).toMatchObject({
      subjectId: "person-1",
      role: "manager",
      issuedBy: { kind: "organization", id: organization.id },
    });
    repository.listGrants.mockResolvedValue([savedGrant]);

    const managementResponse = await GET(
      new Request(
        "https://buffaloprojects.com/api/manage/spaces/space:studio",
        { headers: { Authorization: "Bearer token" } },
      ),
      context(),
    );
    expect(managementResponse.status).toBe(200);
    expect(await managementResponse.json()).toMatchObject({
      space: { id: "space:studio" },
      role: "manager",
    });
  });

  it("rejects a Space manager without operator Organization authority", async () => {
    organizationRepository.listGrants.mockResolvedValue([]);

    const response = await acceptOperator(
      new Request(
        "https://buffaloprojects.com/api/manage/spaces/space:studio/operator-acceptance",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            expectedRevision: 2,
            reason: "Unproven confirmation attempt",
          }),
        },
      ),
      context(),
    );

    expect(response.status).toBe(403);
    expect(repository.update).not.toHaveBeenCalled();
    expect(repository.saveGrant).not.toHaveBeenCalled();
  });

  it("does not let the requester assert an operator Organization", async () => {
    const response = await acceptOperator(
      new Request(
        "https://buffaloprojects.com/api/manage/spaces/space:studio/operator-acceptance",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            expectedRevision: 2,
            reason: "Self-asserted operator",
            organizationId: "organization:attacker",
          }),
        },
      ),
      context(),
    );

    expect(response.status).toBe(400);
    expect(repository.update).not.toHaveBeenCalled();
    expect(repository.saveGrant).not.toHaveBeenCalled();
  });
});
