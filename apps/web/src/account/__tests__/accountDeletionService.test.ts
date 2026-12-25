// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

type FakeDocumentData = { coOwnerIds?: string[] | number };
type FakeUpdateData = {
  coOwnerIds?: object;
  ownerPageHidden?: object;
  ownerPageVisible?: object;
};

type FakeRef = {
  path: string;
  listCollections: () => Promise<FakeCollection[]>;
  collection?: (name: string) => FakeCollection;
  get?: () => Promise<{
    exists: boolean;
    data: () => FakeDocumentData;
  }>;
};

type FakeCollection = {
  doc: (id: string) => FakeRef;
  where: (
    field: string,
    operator: string,
    value: string,
  ) => { get: () => Promise<{ docs: Array<{ ref: FakeRef }> }> };
  get: () => Promise<{
    docs: Array<{
      ref: FakeRef;
      data: () => FakeDocumentData;
      get: (field: string) => string[] | number | undefined;
    }>;
  }>;
  listDocuments: () => Promise<FakeRef[]>;
};

const {
  fakeDb,
  deletedPaths,
  queryCalls,
  updatedProjects,
  deletedStoragePaths,
  storagePrefixes,
  setLinkedDocuments,
  setBuilderChildren,
  setProjectDocuments,
  setEngagementDocuments,
  remainingEngagementPaths,
  setBatchFailure,
  listStorageFiles,
} = vi.hoisted(() => {
  const deletedPaths: string[] = [];
  const deletedStoragePaths: string[] = [];
  const storagePrefixes: string[] = [];
  const queryCalls: string[] = [];
  const updatedProjects: Array<{ path: string; data: FakeUpdateData }> = [];
  const linkedDocuments = new Map<string, FakeRef[]>();
  const rootRefs = new Map<string, FakeRef>();
  const builderChildren: FakeCollection[] = [];
  const projectDocuments = new Map<string, FakeDocumentData>();
  type EngagementData = {
    ownerId: string;
    proposal: { actorId: string; message: string };
  };
  const engagementDocuments = new Map<string, EngagementData>();
  let batchCommitCount = 0;
  let batchFailureAt: number | null = null;
  let batchFailureConsumed = false;

  const makeRef = (path: string, data: FakeDocumentData = {}): FakeRef => {
    const ref: FakeRef = {
      path,
      listCollections: async () =>
        path === "builders/builder-1" ? builderChildren : [],
      collection: (name) => makeCollection(`${path}/${name}`),
      get: async () => ({
        exists: Object.keys(data).length > 0,
        data: () => data,
      }),
    };
    return ref;
  };

  const projectDocs = (prefix?: string) =>
    [...projectDocuments.entries()]
      .filter(([path]) => !prefix || path.startsWith(`${prefix}/`))
      .map(([path, data]) => ({
        ref: makeRef(path, data),
        data: () => data,
        get: (field: string) =>
          field === "coOwnerIds" ? data.coOwnerIds : undefined,
      }));

  function makeCollection(name: string): FakeCollection {
    return {
      doc: (id) => {
        const path = `${name}/${id}`;
        const existing = rootRefs.get(path);
        if (existing) {
          return existing;
        }
        const ref = makeRef(path, projectDocuments.get(path) ?? {});
        rootRefs.set(path, ref);
        return ref;
      },
      where: (field, _operator, value) => ({
        get: async () => ({
          docs:
            name === "projectEngagements"
              ? [...engagementDocuments.entries()]
                  .filter(
                    ([, data]) =>
                      (field === "ownerId" || field === "partyId") &&
                      data[field] === value,
                  )
                  .map(([path]) => ({ ref: makeRef(path) }))
              : name === "projects"
                ? projectDocs().filter(({ data }) => {
                    const coOwnerIds = data().coOwnerIds;
                    return (
                      Array.isArray(coOwnerIds) && coOwnerIds.includes(value)
                    );
                  })
                : (linkedDocuments.get(`${name}.${field}`) ?? []).map(
                    (ref) => ({
                      ref,
                      data: () => ({}),
                      get: () => undefined,
                    }),
                  ),
        }),
      }),
      get: async () => ({ docs: projectDocs(name) }),
      listDocuments: async () =>
        [...projectDocuments.keys()]
          .filter((path) => path.startsWith(`${name}/`))
          .map((path) => makeRef(path, projectDocuments.get(path) ?? {})),
    };
  }

  const fakeDb = {
    collection: (name: string) => {
      const collection = makeCollection(name);
      const originalWhere = collection.where;
      collection.where = (field, operator, value) => {
        queryCalls.push(`${name}.${field}`);
        return originalWhere(field, operator, value);
      };
      return collection;
    },
    collectionGroup: (name: string) => makeCollection(name),
    batch: () => {
      const pendingDeletes: string[] = [];
      const pendingUpdates: Array<{ path: string; data: FakeUpdateData }> = [];
      return {
        delete: (ref: FakeRef) => {
          pendingDeletes.push(ref.path);
        },
        update: (ref: FakeRef, data: FakeUpdateData) => {
          pendingUpdates.push({ path: ref.path, data });
        },
        commit: async () => {
          batchCommitCount += 1;
          if (
            !batchFailureConsumed &&
            batchFailureAt !== null &&
            batchCommitCount === batchFailureAt
          ) {
            batchFailureConsumed = true;
            throw new Error(`batch ${batchCommitCount} failed`);
          }
          deletedPaths.push(...pendingDeletes);
          for (const path of pendingDeletes) {
            engagementDocuments.delete(path);
          }
          updatedProjects.push(...pendingUpdates);
        },
      };
    },
  };

  const listStorageFiles = async (prefix: string) => {
    storagePrefixes.push(prefix);
    return prefix === "profile_images/builder-1/"
      ? [
          {
            delete: async () => {
              deletedStoragePaths.push("profile_images/builder-1/avatar.png");
            },
          },
        ]
      : [];
  };

  return {
    fakeDb,
    deletedPaths,
    deletedStoragePaths,
    storagePrefixes,
    queryCalls,
    updatedProjects,
    setLinkedDocuments: (key: string, refs: FakeRef[]) => {
      linkedDocuments.set(key, refs);
    },
    setBuilderChildren: (children: FakeCollection[]) => {
      builderChildren.splice(0, builderChildren.length, ...children);
    },
    setProjectDocuments: (
      documents: Array<{ path: string; data: FakeDocumentData }>,
    ) => {
      projectDocuments.clear();
      for (const document of documents) {
        projectDocuments.set(document.path, document.data);
      }
    },
    setEngagementDocuments: (
      documents: Array<{ path: string; data: EngagementData }>,
    ) => {
      engagementDocuments.clear();
      for (const document of documents) {
        engagementDocuments.set(document.path, document.data);
      }
    },
    remainingEngagementPaths: () => [...engagementDocuments.keys()],
    setBatchFailure: (commitNumber: number | null) => {
      batchCommitCount = 0;
      batchFailureAt = commitNumber;
      batchFailureConsumed = false;
    },
    listStorageFiles,
    makeRef,
  };
});

import { deleteAccountData } from "@/account/deletion";
import { installAdminDb } from "@/test/adminNetworkFixture";

installAdminDb(fakeDb);

function childCollection(path: string, refs: FakeRef[]): FakeCollection {
  return {
    doc: (id) => ({
      path: `${path}/${id}`,
      listCollections: async () => [],
    }),
    where: () => ({ get: async () => ({ docs: [] }) }),
    get: async () => ({ docs: [] }),
    listDocuments: async () => refs,
  };
}

describe("deleteAccountData", () => {
  beforeEach(() => {
    deletedPaths.splice(0, deletedPaths.length);
    deletedStoragePaths.splice(0, deletedStoragePaths.length);
    storagePrefixes.splice(0, storagePrefixes.length);
    queryCalls.splice(0, queryCalls.length);
    updatedProjects.splice(0, updatedProjects.length);
    setBatchFailure(null);
    setProjectDocuments([]);
    setEngagementDocuments([]);
    setBuilderChildren([
      childCollection("builders/builder-1/projects", [
        {
          path: "builders/builder-1/projects/project-1",
          listCollections: async () => [],
        },
      ]),
      // A save remembers the facts it compares against; it goes with the account.
      childCollection("builders/builder-1/savedOpportunities", [
        {
          path: "builders/builder-1/savedOpportunities/event:night-market",
          listCollections: async () => [],
        },
      ]),
    ]);
  });

  it("removes account trees and explicit UID links without touching unrelated records", async () => {
    setLinkedDocuments("handleIndex.uid", [
      {
        path: "handleIndex/builder-one",
        listCollections: async () => [],
      },
    ]);
    setLinkedDocuments("vouches.builderId", [
      { path: "vouches/owned-vouch", listCollections: async () => [] },
    ]);
    setLinkedDocuments("vouchTokens.builderId", [
      { path: "vouchTokens/owned-token", listCollections: async () => [] },
    ]);
    setLinkedDocuments("project_invites.ownerId", [
      { path: "project_invites/owned-invite", listCollections: async () => [] },
    ]);
    setLinkedDocuments("contribution_requests.requesterId", [
      {
        path: "contribution_requests/owned-request",
        listCollections: async () => [],
      },
    ]);
    setLinkedDocuments("applications.claimedByUid", [
      {
        path: "applications/claimed-application",
        listCollections: async () => [],
      },
    ]);
    setLinkedDocuments("waitlistEntries.uid", [
      { path: "waitlistEntries/owned-entry", listCollections: async () => [] },
    ]);

    await deleteAccountData("builder-1", "builder-one", listStorageFiles);

    expect(deletedPaths).toEqual(
      expect.arrayContaining([
        "builders/builder-1",
        "builders/builder-1/projects/project-1",
        "builders/builder-1/savedOpportunities/event:night-market",
        "users/builder-1",
        "builderSearchIndex/builder-1",
        "handleIndex/builder-one",
        "vouches/owned-vouch",
        "vouchTokens/owned-token",
        "project_invites/owned-invite",
        "contribution_requests/owned-request",
        "applications/claimed-application",
        "waitlistEntries/owned-entry",
      ]),
    );
    expect(deletedPaths).not.toContain("vouches/unrelated-vouch");
    expect(deletedStoragePaths).toEqual([
      "profile_images/builder-1/avatar.png",
    ]);
    expect(storagePrefixes).toEqual([
      "profile_images/builder-1/",
      "covers/builder-1/",
      "project-images/builder-1/",
      "evidence/builder-1/",
      "temp_uploads/builder-1/",
      "record-photos/builder-1/",
    ]);
  });

  it("removes the person's presence marks, calendar links, repository suggestions and last look at Projects", async () => {
    setLinkedDocuments("presenceMarks.uid", [
      {
        path: "presenceMarks/builder-1_night",
        listCollections: async () => [],
      },
    ]);
    setLinkedDocuments("presenceCalendars.uid", [
      { path: "presenceCalendars/feed-token", listCollections: async () => [] },
    ]);

    await deleteAccountData("builder-1", "builder-one", listStorageFiles);

    expect(deletedPaths).toEqual(
      expect.arrayContaining([
        "presenceMarks/builder-1_night",
        "presenceCalendars/feed-token",
        "presenceCalendarOwners/builder-1",
        "recordRepoCandidates/builder-1",
        "projectsVisits/builder-1",
      ]),
    );
    expect(queryCalls).toEqual(
      expect.arrayContaining(["presenceMarks.uid", "presenceCalendars.uid"]),
    );
  });

  it("deletes agent keys, share links, used sign-in links and Organization requests outright", async () => {
    setLinkedDocuments("recordAgentKeys.holderId", [
      { path: "recordAgentKeys/key-1", listCollections: async () => [] },
    ]);
    setLinkedDocuments("recordShareLinks.ownerUid", [
      { path: "recordShareLinks/link-1", listCollections: async () => [] },
    ]);
    setLinkedDocuments("emailDoorRequests.consumedByUid", [
      { path: "emailDoorRequests/door-1", listCollections: async () => [] },
    ]);
    setLinkedDocuments("organizationClaimRequestsV1.claimantSubjectId", [
      {
        path: "organizationClaimRequestsV1/claim-1",
        listCollections: async () => [],
      },
    ]);

    await deleteAccountData("builder-1", "builder-one", listStorageFiles);

    expect(deletedPaths).toEqual(
      expect.arrayContaining([
        "recordAgentKeys/key-1",
        "recordShareLinks/link-1",
        "emailDoorRequests/door-1",
        "organizationClaimRequestsV1/claim-1",
      ]),
    );
  });

  it("does not delete a canonical handle reservation owned by another Builder", async () => {
    setLinkedDocuments("handleIndex.uid", [
      {
        path: "handleIndex/legacy-duplicate-owned-alias",
        listCollections: async () => [],
      },
    ]);

    await deleteAccountData(
      "builder-1",
      "canonical-handle-owned-by-builder-2",
      listStorageFiles,
    );

    expect(deletedPaths).toContain("handleIndex/legacy-duplicate-owned-alias");
    expect(deletedPaths).not.toContain(
      "handleIndex/canonical-handle-owned-by-builder-2",
    );
  });

  it("queries the current token, invite, contribution, and notification ownership links", async () => {
    await deleteAccountData("builder-1", "builder-one", listStorageFiles);

    expect(queryCalls).toEqual(
      expect.arrayContaining([
        "vouches.builderId",
        "vouchTokens.builderId",
        "project_invites.ownerId",
        "project_invites.inviterId",
        "project_invites.inviteeId",
        "project_invites.acceptedBy",
        "contribution_requests.requesterId",
        "notifications.userId",
        "notificationDeliveries.recipientBuilderId",
        "scheduledNotifications.recipientBuilderId",
        "applications.claimedByUid",
      ]),
    );
  });

  it("removes a departing co-owner without deleting the shared Project", async () => {
    setProjectDocuments([
      {
        path: "builders/storage-owner/projects/shared-project",
        data: { coOwnerIds: ["builder-2"] },
      },
    ]);

    const result = await deleteAccountData(
      "builder-2",
      "builder-two",
      listStorageFiles,
    );

    expect(result.storageFilesDeleted).toBe(0);
    expect(updatedProjects).toHaveLength(1);
    expect(updatedProjects[0]?.path).toBe(
      "builders/storage-owner/projects/shared-project",
    );
    expect(updatedProjects[0]?.data).toHaveProperty("coOwnerIds");
    expect(updatedProjects[0]?.data).toHaveProperty("ownerPageVisible");
    expect(updatedProjects[0]?.data).toHaveProperty("ownerPageHidden");
    expect(updatedProjects[0]?.data).toHaveProperty(
      "ownerContributions.builder-2",
    );
    expect(deletedPaths).not.toContain(
      "builders/storage-owner/projects/shared-project",
    );
  });

  it("deletes owner-linked engagements while preserving another owner's shared exchange", async () => {
    setEngagementDocuments([
      {
        path: "projectEngagements/owned-engagement",
        data: {
          ownerId: "builder-1",
          proposal: {
            actorId: "builder-1",
            message: "Private project proposal",
          },
        },
      },
      {
        path: "projectEngagements/shared-other-owner",
        data: {
          ownerId: "storage-owner",
          proposal: {
            actorId: "builder-1",
            message: "Co-owner's shared proposal",
          },
        },
      },
      {
        path: "projectEngagements/unrelated-engagement",
        data: {
          ownerId: "another-owner",
          proposal: { actorId: "another-owner", message: "Unrelated proposal" },
        },
      },
    ]);

    await deleteAccountData("builder-1", "builder-one", listStorageFiles);

    expect(queryCalls).toContain("projectEngagements.ownerId");
    expect(deletedPaths).toContain("projectEngagements/owned-engagement");
    expect(remainingEngagementPaths()).toEqual([
      "projectEngagements/shared-other-owner",
      "projectEngagements/unrelated-engagement",
    ]);
  });

  it("deletes engagements that name the deleted account as the person party, and keeps an Organization's", async () => {
    setEngagementDocuments([
      {
        path: "projectEngagements/as-party",
        data: { ownerId: "maya", partyKind: "builder", partyId: "builder-1" },
      },
      {
        path: "projectEngagements/other-party",
        data: { ownerId: "maya", partyKind: "builder", partyId: "dan" },
      },
      {
        path: "projectEngagements/organization-party",
        data: {
          ownerId: "maya",
          partyKind: "organization",
          partyId: "organization:hub",
        },
      },
    ]);

    await deleteAccountData("builder-1", "builder-one", listStorageFiles);

    expect(queryCalls).toContain("projectEngagements.partyId");
    expect(deletedPaths).toContain("projectEngagements/as-party");
    expect(remainingEngagementPaths()).toEqual([
      "projectEngagements/other-party",
      "projectEngagements/organization-party",
    ]);
  });

  it("refuses to delete a storage owner with shared Projects", async () => {
    setProjectDocuments([
      {
        path: "builders/builder-1/projects/shared-project",
        data: { coOwnerIds: ["another-owner"] },
      },
    ]);

    await expect(
      deleteAccountData("builder-1", "builder-one", listStorageFiles),
    ).rejects.toEqual(
      expect.objectContaining({
        code: "ACCOUNT_DELETION_SHARED_PROJECTS",
        projectIds: ["shared-project"],
      }),
    );
    expect(deletedPaths).toEqual([]);
    expect(deletedStoragePaths).toEqual([]);
  });

  it("fails closed when a project record has malformed co-owner data", async () => {
    setProjectDocuments([
      {
        path: "builders/builder-1/projects/malformed-project",
        data: { coOwnerIds: ["another-owner", 42] },
      },
    ]);
    setBuilderChildren([
      childCollection("builders/builder-1/projects", [
        {
          path: "builders/builder-1/projects/malformed-project",
          listCollections: async () => [],
        },
      ]),
    ]);

    await expect(
      deleteAccountData("builder-1", "builder-one", listStorageFiles),
    ).rejects.toEqual(
      expect.objectContaining({
        code: "ACCOUNT_DELETION_SHARED_PROJECTS",
        projectIds: ["malformed-project"],
      }),
    );
    expect(deletedPaths).toEqual([]);
    expect(deletedStoragePaths).toEqual([]);
  });

  it("does not start Firestore cleanup when storage cleanup fails", async () => {
    const failingStorage = async (_prefix: string) => {
      throw new Error("storage unavailable");
    };

    await expect(
      deleteAccountData("builder-1", "builder-one", failingStorage),
    ).rejects.toThrow("storage unavailable");
    expect(deletedPaths).toEqual([]);
    expect(updatedProjects).toEqual([]);
  });

  it("converges when retrying after the second Firestore batch fails", async () => {
    const linkedRefs = Array.from({ length: 510 }, (_, index) => ({
      path: `vouches/owned-${index}`,
      listCollections: async () => [],
    }));
    setLinkedDocuments("vouches.builderId", linkedRefs);
    setBatchFailure(2);

    await expect(
      deleteAccountData("builder-1", "builder-one", listStorageFiles),
    ).rejects.toThrow("batch 2 failed");
    expect(new Set(deletedPaths).size).toBe(500);

    setBatchFailure(null);
    await expect(
      deleteAccountData("builder-1", "builder-one", listStorageFiles),
    ).resolves.toEqual(
      expect.objectContaining({
        firestoreDocumentsDeleted: expect.any(Number),
      }),
    );

    const finalPaths = new Set(deletedPaths);
    expect(linkedRefs.every((ref) => finalPaths.has(ref.path))).toBe(true);
    expect(finalPaths.has("builders/builder-1")).toBe(true);
    expect(finalPaths.has("vouches/owned-509")).toBe(true);
  });
});
