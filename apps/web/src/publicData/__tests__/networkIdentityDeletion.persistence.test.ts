import { describe, expect, it } from "vitest";

import type { DocumentData } from "firebase-admin/firestore";

import { createFirestoreFixture } from "@/test/firestoreFixture";

import {
  beginNetworkAccountDeletion,
  completeNetworkAccountDeletion,
  createFirestoreNetworkIdentityDeletionStore,
  getNetworkAccountDeletionIntent,
  NetworkIdentityDeletionOwnershipError,
} from "@/publicData/networkIdentityDeletion";

const NOW = "2026-09-02T12:00:00.000Z";

function makeFirestoreFixture() {
  const fixture = createFirestoreFixture();
  const document = (path: string, data: DocumentData) => {
    fixture.seed(path, data);
    return {
      id: path.split("/").at(-1) ?? "",
      ref: { path },
      data: () => data,
    };
  };
  const documents = {
    push: (...items: ReturnType<typeof document>[]) => items.length,
  };
  return {
    database: fixture.db,
    operations: fixture.values,
    grants: documents,
    participants: documents,
    grantsByResource: { set: () => undefined },
    parents: fixture.values,
    created: fixture.created,
    updated: fixture.updated,
    deleted: fixture.deleted,
    document,
  };
}

describe("network deletion audit intent persistence", () => {
  it("creates one timestamped intent, preserves it across retries, and clears it", async () => {
    const fixture = makeFirestoreFixture();

    await expect(
      beginNetworkAccountDeletion(
        " person-1 ",
        new Date(NOW),
        fixture.database,
      ),
    ).resolves.toEqual({ uid: "person-1", requestedAt: NOW });
    await expect(
      beginNetworkAccountDeletion(
        "person-1",
        "2027-01-01T00:00:00.000Z",
        fixture.database,
      ),
    ).resolves.toEqual({ uid: "person-1", requestedAt: NOW });
    await expect(
      getNetworkAccountDeletionIntent(" person-1 ", fixture.database),
    ).resolves.toEqual({ uid: "person-1", requestedAt: NOW });

    await completeNetworkAccountDeletion(" person-1 ", fixture.database);
    await expect(
      getNetworkAccountDeletionIntent("person-1", fixture.database),
    ).resolves.toBeNull();
    expect(fixture.deleted).toContain(
      "networkAccountDeletionOperations/person-1",
    );
  });
});

describe("Firestore network deletion store", () => {
  it("reads grants and participants through their owned collection boundaries", async () => {
    const fixture = makeFirestoreFixture();
    fixture.document("organizationsV2/org-1/grants/org-owner", {
      organizationId: "org-1",
      subjectId: "person-1",
      role: "owner",
      status: "active",
      effectiveAt: { toDate: () => new Date(NOW) },
      expiresAt: null,
      revision: 2,
    });
    fixture.document("spacesV2/space-1/grants/space-manager", {
      spaceId: "space-1",
      subjectId: "person-1",
      role: "manager",
      status: "active",
      effectiveAt: NOW,
      expiresAt: null,
    });
    fixture.document("cohortsV2/cohort-1/grants/cohort-convener", {
      resourceId: "cohort-1",
      subjectId: "person-1",
      role: "convener",
      status: "active",
      effectiveAt: NOW,
      expiresAt: null,
      revision: 1,
    });
    fixture.document("other/grants/ignored", {
      subjectId: "person-1",
      role: "owner",
      status: "active",
    });
    fixture.participants.push(
      fixture.document("cohortsV2/cohort-1/participants/member-1", {
        cohortId: "cohort-1",
        subjectId: "person-1",
        role: "participant",
        status: "active",
        revision: 1,
      }),
      fixture.document("other/cohort-1/participants/ignored", {
        subjectId: "person-1",
        role: "participant",
        status: "active",
        revision: 1,
      }),
    );

    const store = createFirestoreNetworkIdentityDeletionStore(fixture.database);
    await expect(store.listGrants("person-1")).resolves.toHaveLength(3);
    await expect(store.listParticipants("person-1")).resolves.toEqual([
      expect.objectContaining({
        resourceId: "cohort-1",
        participantId: "member-1",
        revision: 1,
      }),
    ]);
    await expect(
      store.listResourceGrants("organization", "org-1"),
    ).resolves.toEqual([
      expect.objectContaining({
        resourceType: "organization",
        resourceId: "org-1",
      }),
    ]);
  });

  it("rechecks authority and applies one bounded transaction across resources", async () => {
    const fixture = makeFirestoreFixture();
    const ownOrg = fixture.document("organizationsV2/org-1/grants/org-owner", {
      organizationId: "org-1",
      subjectId: "person-1",
      role: "owner",
      status: "active",
      effectiveAt: NOW,
      expiresAt: null,
      revision: 2,
    });
    fixture.document("organizationsV2/org-1/grants/org-successor", {
      organizationId: "org-1",
      subjectId: "person-2",
      role: "owner",
      status: "active",
      effectiveAt: NOW,
      expiresAt: null,
      revision: 3,
    });
    const ownSpace = fixture.document("spacesV2/space-1/grants/space-manager", {
      spaceId: "space-1",
      subjectId: "person-1",
      role: "manager",
      status: "active",
      effectiveAt: NOW,
      expiresAt: null,
    });
    fixture.document("spacesV2/space-1/grants/space-owner", {
      spaceId: "space-1",
      subjectId: "person-2",
      role: "owner",
      status: "active",
      effectiveAt: NOW,
      expiresAt: null,
    });
    const activeParticipant = fixture.document(
      "cohortsV2/cohort-1/participants/member-1",
      {
        cohortId: "cohort-1",
        subjectId: "person-1",
        role: "participant",
        status: "active",
        revision: 1,
      },
    );
    const invitedParticipant = fixture.document(
      "cohortsV2/cohort-1/participants/member-2",
      {
        cohortId: "cohort-1",
        subjectId: "person-1",
        role: "participant",
        status: "invited",
        revision: 2,
      },
    );
    fixture.document("cohortsV2/cohort-1/participants/member-3", {
      cohortId: "cohort-1",
      subjectId: "person-1",
      role: "participant",
      status: "left",
      revision: 3,
    });
    fixture.parents.set("organizationsV2/org-1", { revision: 4 });
    fixture.parents.set("spacesV2/space-1", { revision: 7 });
    fixture.parents.set("cohortsV2/cohort-1", { revision: 2 });

    const store = createFirestoreNetworkIdentityDeletionStore(fixture.database);
    const result = await store.apply(
      { subjectId: "person-1", checkedAt: NOW, grants: [], participants: [] },
      NOW,
    );

    expect(result).toEqual({
      grantsRevoked: 2,
      participantsLeft: 2,
      aggregatesRevised: 3,
    });
    expect(fixture.updated.map(({ path }) => path)).toEqual(
      expect.arrayContaining([
        ownOrg.ref.path,
        ownSpace.ref.path,
        activeParticipant.ref.path,
        invitedParticipant.ref.path,
        "organizationsV2/org-1",
        "spacesV2/space-1",
        "cohortsV2/cohort-1",
      ]),
    );
    expect(fixture.created.map(({ path }) => path)).toEqual(
      expect.arrayContaining([
        expect.stringContaining("organizationsV2/org-1/revisions/"),
        expect.stringContaining("spacesV2/space-1/revisions/"),
        expect.stringContaining("cohortsV2/cohort-1/revisions/"),
      ]),
    );
  });

  it("blocks a transaction when the deleting subject is the last authority", async () => {
    const fixture = makeFirestoreFixture();
    fixture.document("organizationsV2/org-1/grants/org-owner", {
      organizationId: "org-1",
      subjectId: "person-1",
      role: "owner",
      status: "active",
      effectiveAt: NOW,
      expiresAt: null,
      revision: 1,
    });
    fixture.parents.set("organizationsV2/org-1", { revision: 1 });

    const store = createFirestoreNetworkIdentityDeletionStore(fixture.database);
    await expect(
      store.apply(
        { subjectId: "person-1", checkedAt: NOW, grants: [], participants: [] },
        NOW,
      ),
    ).rejects.toBeInstanceOf(NetworkIdentityDeletionOwnershipError);
    expect(fixture.updated).toHaveLength(0);
  });
});
