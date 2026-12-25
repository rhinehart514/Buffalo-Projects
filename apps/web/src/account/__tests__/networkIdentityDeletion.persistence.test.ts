import { describe, expect, it } from "vitest";

import { Timestamp, type DocumentData } from "firebase-admin/firestore";

import { createFirestoreFixture } from "@/test/firestoreFixture";

import {
  beginNetworkAccountDeletion,
  completeNetworkAccountDeletion,
  createFirestoreNetworkIdentityDeletionStore,
  getNetworkAccountDeletionIntent,
  NetworkIdentityDeletionOwnershipError,
} from "@/account/networkIdentityDeletion";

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
      effectiveAt: Timestamp.fromDate(new Date(NOW)),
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

    // A grant the departing person issued to someone who stays.
    fixture.document("organizationsV2/org-1/grants/org-member", {
      organizationId: "org-1",
      subjectId: "person-3",
      role: "steward",
      issuerId: "person-1",
      status: "active",
      effectiveAt: NOW,
      expiresAt: null,
      revision: 1,
    });

    const store = createFirestoreNetworkIdentityDeletionStore(fixture.database);
    const result = await store.apply(
      { subjectId: "person-1", checkedAt: NOW, grants: [], participants: [] },
      NOW,
    );

    // Every grant and Cohort place goes, an already-left one included.
    expect(result).toEqual({
      grantsDeleted: 2,
      participantsDeleted: 3,
      aggregatesRevised: 3,
    });
    expect(fixture.deleted).toEqual(
      expect.arrayContaining([
        ownOrg.ref.path,
        ownSpace.ref.path,
        activeParticipant.ref.path,
        invitedParticipant.ref.path,
        "cohortsV2/cohort-1/participants/member-3",
      ]),
    );
    expect(fixture.parents.get(ownOrg.ref.path)).toBeUndefined();
    expect(
      fixture.parents.get("organizationsV2/org-1/grants/org-member"),
    ).toMatchObject({ subjectId: "person-3", issuerId: "deleted-account" });
    expect(fixture.updated.map(({ path }) => path)).toEqual(
      expect.arrayContaining([
        "organizationsV2/org-1",
        "spacesV2/space-1",
        "cohortsV2/cohort-1",
      ]),
    );
    // The change log says an account was deleted, never which one.
    const entries = fixture.created.filter(({ path }) =>
      path.includes("/revisions/"),
    );
    expect(entries.map(({ path }) => path)).toEqual(
      expect.arrayContaining([
        expect.stringContaining("organizationsV2/org-1/revisions/"),
        expect.stringContaining("spacesV2/space-1/revisions/"),
        expect.stringContaining("cohortsV2/cohort-1/revisions/"),
      ]),
    );
    expect(JSON.stringify(entries)).not.toContain("person-1");
    expect(entries[0]?.data).toMatchObject({ actorId: "deleted-account" });
  });

  it("takes the person off an Organization's change log and invitations, keeping them for others", async () => {
    const fixture = makeFirestoreFixture();
    fixture.document("organizationsV2/org-1/revisions/r1", {
      actorId: "person-1",
      reason: "Edited the page",
    });
    fixture.document("organizationsV2/org-1/revisions/r2", {
      actorId: "person-2",
      reason: "Edited the page",
    });
    fixture.document("organizationsV2/org-1/invitations/sent", {
      inviterId: "person-1",
      acceptedSubjectId: "person-2",
    });
    fixture.document("organizationsV2/org-1/invitations/accepted", {
      inviterId: "person-2",
      acceptedSubjectId: "person-1",
    });

    const store = createFirestoreNetworkIdentityDeletionStore(fixture.database);
    await expect(
      store.forgetHistory("person-1", ["org-1", "org-1"]),
    ).resolves.toBe(1);

    expect(fixture.parents.get("organizationsV2/org-1/revisions/r1")).toEqual({
      actorId: "deleted-account",
      reason: "Edited the page",
    });
    expect(fixture.parents.get("organizationsV2/org-1/revisions/r2")).toEqual({
      actorId: "person-2",
      reason: "Edited the page",
    });
    expect(
      fixture.parents.get("organizationsV2/org-1/invitations/sent"),
    ).toEqual({ inviterId: "deleted-account", acceptedSubjectId: "person-2" });
    expect(
      fixture.parents.has("organizationsV2/org-1/invitations/accepted"),
    ).toBe(false);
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
