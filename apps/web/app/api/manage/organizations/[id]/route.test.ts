import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifySubject, repository } = vi.hoisted(() => {
  const repository = {
    get: vi.fn(),
    getBySlug: vi.fn(),
    listGrants: vi.fn(),
    updateAuthoredFields: vi.fn(),
    save: vi.fn(),
    listSourceConnections: vi.fn(),
    listIdentityResolutions: vi.fn(),
  };
  return { verifySubject: vi.fn(), repository };
});

vi.mock("@/lib/http/networkAuth", () => ({
  verifyNetworkSubject: verifySubject,
}));

vi.mock("@/organizations/repository", () => ({
  createOrganizationRepository: vi.fn(() => repository),
  OrganizationRepositoryError: class OrganizationRepositoryError extends Error {
    code = "repository_error";
  },
}));

import { GET, PATCH } from "./route";
import { POST as POST_EXPORT } from "./export/route";
import { POST as POST_ACTIVATE } from "./activate/route";
import { POST as POST_PUBLISH } from "./publish/route";
import { POST as POST_PREVIEW } from "./preview/route";
import { POST as POST_WITHDRAW } from "./withdraw/route";

const organization = {
  schemaVersion: 1,
  id: "organization:test",
  slug: "test-organization",
  displayName: "Test Organization",
  aliases: [],
  identityState: "reviewed",
  lifecycle: "active",
  stewardship: "stewarded",
  canonicalWebsite: "https://example.org",
  authoredDescription: null,
  authoredLinks: [],
  createdAt: "2026-09-01T00:00:00.000Z",
  updatedAt: "2026-09-01T00:00:00.000Z",
  revision: 1,
} as const;

const grant = {
  organizationId: organization.id,
  subjectId: "person-1",
  subjectKind: "person",
  role: "owner",
  status: "active",
  effectiveAt: "2026-01-01T00:00:00.000Z",
  expiresAt: null,
  revokedAt: null,
} as const;

const subject = {
  uid: "person-1",
  email: "person@example.org",
  emailVerified: true,
};

function context(id = organization.id) {
  return { params: Promise.resolve({ id }) };
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- The request helper serializes both valid and malformed test fixtures.
function request(body?: unknown): Request {
  return new Request(
    "https://buffaloprojects.com/api/manage/organizations/organization:test",
    {
      method: body === undefined ? "GET" : "PATCH",
      headers:
        body === undefined
          ? { Authorization: "Bearer token" }
          : {
              Authorization: "Bearer token",
              "content-type": "application/json",
            },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    },
  );
}

describe("Organization stewardship management routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifySubject.mockResolvedValue(subject);
    repository.get.mockResolvedValue(organization);
    repository.getBySlug.mockResolvedValue(null);
    repository.listGrants.mockResolvedValue([grant]);
    repository.listSourceConnections.mockResolvedValue([]);
    repository.listIdentityResolutions.mockResolvedValue([]);
    repository.save.mockResolvedValue({ ...organization, revision: 2 });
    repository.updateAuthoredFields.mockResolvedValue({
      ...organization,
      displayName: "Updated Organization",
      revision: 2,
    });
  });

  it("requires authentication and collapses unauthorized access to unavailable", async () => {
    verifySubject.mockResolvedValue(null);
    expect((await GET(request(), context())).status).toBe(401);

    verifySubject.mockResolvedValue(subject);
    repository.listGrants.mockResolvedValue([]);
    const response = await GET(request(), context());
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: "Organization is unavailable",
    });
  });

  it("returns the grant-derived private record without returning grants", async () => {
    const response = await GET(request(), context());

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({
      ok: true,
      organization: { id: organization.id },
      role: "owner",
    });
    expect(body.grants).toBeUndefined();
  });

  it("rejects unknown authored update fields before domain invocation", async () => {
    const response = await PATCH(
      request({
        schemaVersion: 1,
        expectedRevision: 1,
        reason: "Correct the public organization name",
        displayName: "Updated Organization",
        lifecycle: "closed",
      }),
      context(),
    );

    expect(response.status).toBe(400);
    expect(repository.updateAuthoredFields).not.toHaveBeenCalled();
  });

  it("passes the verified actor and expected revision to authored mutation", async () => {
    const response = await PATCH(
      request({
        schemaVersion: 1,
        expectedRevision: 1,
        reason: "Correct the public organization name",
        displayName: "Updated Organization",
      }),
      context(),
    );

    expect(response.status).toBe(200);
    expect(repository.updateAuthoredFields).toHaveBeenCalledWith(
      organization.id,
      { displayName: "Updated Organization" },
      expect.objectContaining({
        actorId: subject.uid,
        expectedRevision: 1,
        changedFields: ["displayName"],
      }),
    );
    expect(await response.json()).toMatchObject({
      ok: true,
      revision: 2,
      changedFields: ["displayName"],
    });
  });

  it("refuses publish and export commands based on a stale revision", async () => {
    const publish = await POST_PUBLISH(
      new Request(
        "https://buffaloprojects.com/api/manage/organizations/organization:test/publish",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer token",
            "content-type": "application/json",
          },
          body: JSON.stringify({
            schemaVersion: 1,
            expectedRevision: 0,
            reason: "Publish reviewed description",
            authoredDescription: "Reviewed description",
          }),
        },
      ),
      context(),
    );
    const exported = await POST_EXPORT(
      new Request(
        "https://buffaloprojects.com/api/manage/organizations/organization:test/export",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer token",
            "content-type": "application/json",
          },
          body: JSON.stringify({ schemaVersion: 1, expectedRevision: 0 }),
        },
      ),
      context(),
    );

    expect(publish.status).toBe(409);
    expect(exported.status).toBe(409);
  });

  it("compiles a non-mutating public review at the expected revision", async () => {
    repository.listSourceConnections.mockResolvedValue([]);
    repository.listIdentityResolutions.mockResolvedValue([]);

    const response = await POST_PREVIEW(
      new Request(
        "https://buffaloprojects.com/api/manage/organizations/organization:test/preview",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer token",
            "content-type": "application/json",
          },
          body: JSON.stringify({
            schemaVersion: 1,
            expectedRevision: 1,
            reason: "Preview reviewed description",
            authoredDescription: "Reviewed description",
          }),
        },
      ),
      context(),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      ok: true,
      expectedRevision: 1,
      previewRevision: 2,
      publicImpact: "none",
    });
    expect(repository.updateAuthoredFields).not.toHaveBeenCalled();
  });

  it("publishes the reviewed authored fields and returns their exact projection", async () => {
    repository.updateAuthoredFields.mockResolvedValue({
      ...organization,
      authoredDescription: "Reviewed description",
      revision: 2,
    });

    const response = await POST_PUBLISH(
      new Request(
        "https://buffaloprojects.com/api/manage/organizations/organization:test/publish",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer token",
            "content-type": "application/json",
          },
          body: JSON.stringify({
            schemaVersion: 1,
            expectedRevision: 1,
            reason: "Publish reviewed description",
            authoredDescription: "Reviewed description",
          }),
        },
      ),
      context(),
    );

    expect(response.status).toBe(200);
    expect(repository.updateAuthoredFields).toHaveBeenCalledWith(
      organization.id,
      { authoredDescription: "Reviewed description" },
      expect.objectContaining({
        actorId: subject.uid,
        expectedRevision: 1,
      }),
    );
    expect(await response.json()).toMatchObject({
      ok: true,
      organization: {
        revision: 2,
        authoredDescription: "Reviewed description",
      },
      projection: {
        organization: {
          revision: 2,
          authoredDescription: "Reviewed description",
        },
      },
    });
  });

  it("previews an inactive draft before owner-only activation", async () => {
    repository.get.mockResolvedValue({
      ...organization,
      lifecycle: "inactive",
    });
    const body = JSON.stringify({
      schemaVersion: 1,
      expectedRevision: 1,
      reason: "Edit a withdrawn record",
      authoredDescription: "Private draft",
    });
    const init = {
      method: "POST",
      headers: {
        Authorization: "Bearer token",
        "content-type": "application/json",
      },
      body,
    };

    const preview = await POST_PREVIEW(
      new Request("https://example.test/preview", init),
      context(),
    );
    const publish = await POST_PUBLISH(
      new Request("https://example.test/publish", init),
      context(),
    );
    const activate = await POST_ACTIVATE(
      new Request("https://example.test/activate", init),
      context(),
    );

    expect(preview.status).toBe(200);
    expect(publish.status).toBe(409);
    expect(activate.status).toBe(200);
    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({ lifecycle: "active", revision: 2 }),
      expect.objectContaining({
        actorId: subject.uid,
        expectedRevision: 1,
        changedFields: expect.arrayContaining(["lifecycle"]),
      }),
    );
    expect(repository.updateAuthoredFields).not.toHaveBeenCalled();
  });

  it("rejects inactive activation for stewards and stale revisions", async () => {
    repository.get.mockResolvedValue({
      ...organization,
      lifecycle: "inactive",
    });
    repository.listGrants.mockResolvedValue([{ ...grant, role: "steward" }]);
    const body = {
      schemaVersion: 1,
      expectedRevision: 1,
      reason: "Attempt to reactivate the record",
      authoredDescription: "A reviewed draft",
    };
    const steward = await POST_ACTIVATE(
      new Request("https://example.test/activate", {
        method: "POST",
        headers: {
          Authorization: "Bearer token",
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
      }),
      context(),
    );
    expect(steward.status).toBe(404);
    expect(repository.save).not.toHaveBeenCalled();

    repository.listGrants.mockResolvedValue([grant]);
    const stale = await POST_ACTIVATE(
      new Request("https://example.test/activate", {
        method: "POST",
        headers: {
          Authorization: "Bearer token",
          "content-type": "application/json",
        },
        body: JSON.stringify({ ...body, expectedRevision: 0 }),
      }),
      context(),
    );
    expect(stale.status).toBe(409);
    expect(repository.save).not.toHaveBeenCalled();
  });

  it("keeps Organization withdrawal owner-only and revision-bound", async () => {
    repository.save.mockResolvedValue({
      ...organization,
      lifecycle: "inactive",
      stewardship: "unclaimed",
      revision: 2,
    });
    const response = await POST_WITHDRAW(
      new Request("https://example.test/withdraw", {
        method: "POST",
        headers: {
          Authorization: "Bearer token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          schemaVersion: 1,
          expectedRevision: 1,
          reason: "Withdraw the public record",
        }),
      }),
      context(),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      ok: true,
      organization: { lifecycle: "inactive", revision: 2 },
      publicImpact: "withdrawn",
    });

    repository.listGrants.mockResolvedValue([{ ...grant, role: "steward" }]);
    const steward = await POST_WITHDRAW(
      new Request("https://example.test/withdraw", {
        method: "POST",
        headers: {
          Authorization: "Bearer token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          schemaVersion: 1,
          expectedRevision: 1,
          reason: "Attempt to withdraw the public record",
        }),
      }),
      context(),
    );
    expect(steward.status).toBe(404);
  });
  it("protects exports and previews against anonymous, invalid, and stale requests", async () => {
    for (const handler of [POST_EXPORT, POST_PREVIEW]) {
      verifySubject.mockResolvedValue(null);
      expect((await handler(request({}), context())).status).toBe(401);
      verifySubject.mockResolvedValue(subject);
      expect((await handler(request({}), context())).status).toBe(400);
      expect(
        (
          await handler(
            request(
              handler === POST_EXPORT
                ? { schemaVersion: 1, expectedRevision: 99 }
                : {
                    schemaVersion: 1,
                    expectedRevision: 99,
                    reason: "Review edit",
                    displayName: "Updated",
                  },
            ),
            context(),
          )
        ).status,
      ).toBe(409);
    }
  });
});
