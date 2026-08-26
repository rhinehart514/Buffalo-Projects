// oxlint-disable anti-slop/no-module-mocking -- exercise Firestore ownership boundaries with deterministic documents.
import { createHash } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  fakeAdminDb,
  externalDoc,
  externalCollection,
  requestDoc,
  requestCollection,
} = vi.hoisted(() => {
  const externalDoc = {
    id: "external-1",
    exists: true,
    data: vi.fn(() => ({})),
    set: vi.fn(async () => undefined),
    update: vi.fn(async () => undefined),
    get: vi.fn(async () => externalDoc),
  };
  const externalCollection = {
    doc: vi.fn(() => externalDoc),
    orderBy: vi.fn(() => ({
      limit: vi.fn(() => ({ get: vi.fn(async () => ({ docs: [] })) })),
    })),
  };
  const requestDoc = {
    id: "request-1",
    exists: true,
    data: vi.fn(() => ({})),
    set: vi.fn(async () => undefined),
    update: vi.fn(async () => undefined),
    get: vi.fn(async () => requestDoc),
  };
  const requestCollection = {
    doc: vi.fn(() => requestDoc),
    where: vi.fn(() => ({
      orderBy: vi.fn(() => ({
        limit: vi.fn(() => ({ get: vi.fn(async () => ({ docs: [] })) })),
      })),
    })),
  };
  const builders = {
    doc: vi.fn(() => ({ collection: vi.fn(() => externalCollection) })),
  };
  return {
    externalDoc,
    externalCollection,
    requestDoc,
    requestCollection,
    fakeAdminDb: {
      collection: vi.fn((name: string) =>
        name === "builders" ? builders : requestCollection,
      ),
    },
  };
});

vi.mock("@/services/firebaseAdmin", () => ({ adminDb: fakeAdminDb }));
vi.mock("nanoid", () => ({ nanoid: vi.fn(() => "deterministic-token") }));

import {
  createContributionRequest,
  createExternalProjectRef,
  getContributionRequestsForRequester,
  getExternalProjectRef,
  getExternalProjectRefs,
  updateContributionRequest,
  updateExternalProjectRef,
} from "../contributionAttributionService";

describe("contribution attribution ownership and normalization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    externalDoc.exists = true;
    externalDoc.data.mockReturnValue({});
    requestDoc.exists = true;
    requestDoc.data.mockReturnValue({});
  });

  it("scopes external projects to the builder and normalizes create input", async () => {
    const result = await createExternalProjectRef("builder-a", {
      title: "  A project with a long owner name  ",
      description: ` ${"d".repeat(2_100)} `,
      sourceUrl: " https://example.com/project ",
      githubRepoUrl: " https://github.com/acme/project ",
      ownerEmail: " OWNER@EXAMPLE.COM ",
      ownerName: " Owner ",
    });

    expect(fakeAdminDb.collection).toHaveBeenCalledWith("builders");
    expect(externalDoc.set).toHaveBeenCalledWith(
      expect.objectContaining({
        builderId: "builder-a",
        title: "A project with a long owner name",
        description: "d".repeat(2_000),
        sourceUrl: "https://example.com/project",
        githubRepoUrl: "https://github.com/acme/project",
        ownerEmail: "owner@example.com",
        ownerName: "Owner",
        ownershipStatus: "owner_requested",
      }),
    );
    expect(result).toMatchObject({
      id: "external-1",
      builderId: "builder-a",
      ownerEmail: "owner@example.com",
      ownershipStatus: "owner_requested",
    });
  });

  it("returns mapped project records with safe defaults and date conversion", async () => {
    const created = new Date("2026-08-20T00:00:00Z");
    externalDoc.data.mockReturnValue({
      title: "Imported project",
      description: null,
      sourceUrl: "https://example.com",
      ownershipStatus: "claimed",
      createdAt: created,
      updatedAt: "2026-08-21T00:00:00Z",
    });
    const query = {
      docs: [externalDoc],
    };
    externalCollection.orderBy.mockReturnValueOnce({
      limit: vi.fn(() => ({ get: vi.fn(async () => query) })),
    });

    await expect(getExternalProjectRefs("builder-a")).resolves.toMatchObject([
      {
        id: "external-1",
        builderId: "builder-a",
        title: "Imported project",
        ownershipStatus: "claimed",
        createdAt: created,
        updatedAt: new Date("2026-08-21T00:00:00Z"),
      },
    ]);
    expect(externalCollection.orderBy).toHaveBeenCalledWith(
      "updatedAt",
      "desc",
    );

    externalDoc.exists = false;
    await expect(
      getExternalProjectRef("builder-a", "missing"),
    ).resolves.toBeNull();
  });

  it("updates only supplied project fields and preserves the builder scope", async () => {
    await updateExternalProjectRef("builder-a", "external-1", {
      title: " Updated ",
      description: undefined,
      ownershipStatus: "claimed",
    });

    expect(externalDoc.update).toHaveBeenCalledWith(
      expect.objectContaining({
        title: " Updated ",
        ownershipStatus: "claimed",
        updatedAt: expect.anything(),
      }),
    );
    expect(externalDoc.update.mock.calls[0]?.[0]).not.toHaveProperty(
      "description",
    );
  });

  it("rejects contribution requests when the external project is absent", async () => {
    externalDoc.exists = false;

    await expect(
      createContributionRequest("builder-a", {
        externalProjectRefId: "missing",
        ownerEmail: "owner@example.com",
      }),
    ).rejects.toThrow("External project context not found");
    expect(requestDoc.set).not.toHaveBeenCalled();
  });

  it("creates an owner request with a hashed expiring token and updates attribution", async () => {
    externalDoc.exists = true;
    externalDoc.data.mockReturnValue({ title: "Project" });

    const result = await createContributionRequest("builder-a", {
      externalProjectRefId: "external-1",
      workEntryIds: ["entry-1", "entry-2"],
      ownerEmail: " OWNER@EXAMPLE.COM ",
      ownerName: " Owner ",
    });

    const payload = requestDoc.set.mock.calls[0]?.[0] as Record<
      string,
      unknown
    >;
    expect(payload).toEqual(
      expect.objectContaining({
        requesterId: "builder-a",
        externalProjectRefId: "external-1",
        workEntryIds: ["entry-1", "entry-2"],
        ownerEmail: "owner@example.com",
        ownerName: "Owner",
        tokenHash: createHash("sha256")
          .update("deterministic-token")
          .digest("hex"),
        status: "owner_requested",
      }),
    );
    expect(result.token).toBe("deterministic-token");
    expect(result.request.tokenHash).toBe(payload["tokenHash"]);
    expect(result.request.tokenExpiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(externalDoc.update).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerEmail: "owner@example.com",
        ownerName: "Owner",
        ownershipStatus: "owner_requested",
      }),
    );
  });

  it("maps requester records and preserves malformed-date safety", async () => {
    requestDoc.data.mockReturnValue({
      requesterId: "builder-a",
      externalProjectRefId: "external-1",
      workEntryIds: undefined,
      ownerEmail: "owner@example.com",
      tokenHash: "hash",
      tokenExpiresAt: "not-a-date",
      status: undefined,
      createdAt: "2026-08-20T00:00:00Z",
      updatedAt: "2026-08-20T00:00:00Z",
    });
    const query = {
      docs: [requestDoc],
    };
    requestCollection.where.mockReturnValueOnce({
      orderBy: vi.fn(() => ({
        limit: vi.fn(() => ({ get: vi.fn(async () => query) })),
      })),
    });

    await expect(
      getContributionRequestsForRequester("builder-a"),
    ).resolves.toMatchObject([
      {
        id: "request-1",
        requesterId: "builder-a",
        workEntryIds: [],
        status: "draft",
      },
    ]);
  });

  it("authorizes request updates by requester and supports revocation", async () => {
    requestDoc.data.mockReturnValue({
      requesterId: "other-builder",
      status: "owner_requested",
    });
    await expect(
      updateContributionRequest("builder-a", "request-1", {
        status: "revoked",
      }),
    ).rejects.toThrow("Contribution request not found");

    requestDoc.data.mockReturnValue({
      requesterId: "builder-a",
      status: "owner_requested",
    });
    await updateContributionRequest("builder-a", "request-1", {
      status: "revoked",
      declinedReason: "Not my project",
    });
    expect(requestDoc.update).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "revoked",
        declinedReason: "Not my project",
        updatedAt: expect.anything(),
      }),
    );
  });

  it("surfaces Firestore write failures instead of claiming attribution succeeded", async () => {
    externalDoc.set.mockRejectedValueOnce(new Error("Firestore unavailable"));

    await expect(
      createExternalProjectRef("builder-a", { title: "Project" }),
    ).rejects.toThrow("Firestore unavailable");
  });
});
