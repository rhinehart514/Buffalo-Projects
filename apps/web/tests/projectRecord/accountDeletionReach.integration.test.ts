import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { deleteEmailRecordsOf } from "@/account/deletion";
import { firestoreDoorStore } from "@/emailDoor/store";
import {
  createOrganizationClaimRequestStore,
  FORMER_CLAIMANT_ACTOR,
  organizationClaimRequestId,
} from "@/organizations/claimRequests";
import { organizationRecordFixture } from "@/organizationRecord/testFixtures";
import {
  createFirestoreNetworkIdentityDeletionStore,
  DELETED_ACCOUNT_ACTOR,
  revokeAndLeaveNetworkIdentities,
} from "@/account/networkIdentityDeletion";

/**
 * What account deletion reaches beyond the builder tree, against a real
 * Firestore: Organization requests (withdrawn, then deleted), grants
 * (deleted, with the change log naming nobody), and what is kept by email
 * address (Tuesday night sign-ups, email alerts, sign-in links). Each test
 * uses its own ids, so they never see each other's documents.
 */

let db: Firestore;
const AT = "2026-12-15T12:00:00.000Z";

beforeAll(() => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "account-deletion"),
  );
});
afterAll(async () => {
  await db.terminate();
});

async function exists(path: string) {
  return (await db.doc(path).get()).exists;
}

async function allUnder(path: string) {
  const collections = await db.doc(path).listCollections();
  const documents = await Promise.all(
    collections.map((collection) => collection.get()),
  );
  return documents.flatMap((snapshot) =>
    snapshot.docs.map((document) => document.data()),
  );
}

function ask(organizationId: string, slug: string, subjectId: string) {
  return createOrganizationClaimRequestStore(db).createPending({
    organizationId,
    organizationSlug: slug,
    organizationRevision: 0,
    organization: organizationRecordFixture({
      id: organizationId,
      slug,
      stewardship: "unclaimed",
      revision: 0,
    }),
    claimantSubjectId: subjectId,
    claimantEmail: `${subjectId}@example.org`,
    reason: "I look after this page",
    evidenceUrls: [],
    now: AT,
  });
}

describe("Organization requests", () => {
  it("lets only the claimant withdraw, and deletion forgets every request", async () => {
    const store = createOrganizationClaimRequestStore(db);
    await ask("organization:reach-a", "reach-a", "reach-ada");
    await ask("organization:reach-b", "reach-b", "reach-ada");

    await expect(
      store.withdraw({
        organizationId: "organization:reach-a",
        subjectId: "reach-ben",
        now: AT,
      }),
    ).rejects.toMatchObject({ code: "unavailable" });
    const adaRequest = `organizationClaimRequestsV1/${organizationClaimRequestId("organization:reach-a", "reach-ada")}`;
    expect(await exists(adaRequest)).toBe(true);

    await store.withdraw({
      organizationId: "organization:reach-a",
      subjectId: "reach-ada",
      now: AT,
    });
    expect(await exists(adaRequest)).toBe(false);
    const pageA = await db.doc("organizationsV2/organization:reach-a").get();
    expect(pageA.get("stewardship")).toBe("unclaimed");
    const logA = await allUnder("organizationsV2/organization:reach-a");
    expect(logA.map((entry) => entry["actorId"])).toEqual([
      FORMER_CLAIMANT_ACTOR,
      FORMER_CLAIMANT_ACTOR,
    ]);

    await expect(store.forgetSubject("reach-ada", AT)).resolves.toEqual({
      requestsDeleted: 1,
    });
    const left = await db
      .collection("organizationClaimRequestsV1")
      .where("claimantSubjectId", "==", "reach-ada")
      .get();
    expect(left.size).toBe(0);
    expect(
      JSON.stringify(await allUnder("organizationsV2/organization:reach-b")),
    ).not.toContain("reach-ada");
  });
});

describe("Organization grants", () => {
  it("deletes the person's grants and leaves a change log that names nobody", async () => {
    const org = "organizationsV2/organization:reach-grants";
    await db.doc(org).set({ revision: 3 });
    const grant = (subjectId: string, role: string, issuerId: string) => ({
      organizationId: "organization:reach-grants",
      subjectId,
      role,
      issuerId,
      status: "active",
      effectiveAt: AT,
      expiresAt: null,
      revision: 1,
    });
    await db
      .doc(`${org}/grants/leaving`)
      .set(grant("reach-cal", "owner", "admin"));
    await db
      .doc(`${org}/grants/staying`)
      .set(grant("reach-dee", "owner", "reach-cal"));
    await db
      .doc(`${org}/revisions/edit`)
      .set({ actorId: "reach-cal", reason: "Edited the page" });

    const store = createFirestoreNetworkIdentityDeletionStore(db);
    const result = await revokeAndLeaveNetworkIdentities("reach-cal", {
      store,
      now: AT,
    });

    expect(result).toMatchObject({ grantsDeleted: 1, entriesAnonymized: 1 });
    expect(await exists(`${org}/grants/leaving`)).toBe(false);
    expect((await db.doc(`${org}/grants/staying`).get()).data()).toMatchObject({
      subjectId: "reach-dee",
      issuerId: DELETED_ACCOUNT_ACTOR,
    });
    const everything = JSON.stringify(await allUnder(org));
    expect(everything).not.toContain("reach-cal");
    expect(everything).toContain("An account was deleted");
  });
});

describe("What is kept by email address", () => {
  it("sweeps expired sign-in links as new ones are made", async () => {
    const store = firestoreDoorStore(db);
    const old = await store.create(
      {
        email: "reach-sweep@example.org",
        intent: { kind: "account", payload: null },
        returnTo: "/jobs",
      },
      new Date("2026-12-01T00:00:00.000Z"),
    );
    await store.create(
      {
        email: "reach-new@example.org",
        intent: { kind: "account", payload: null },
        returnTo: "/jobs",
      },
      new Date(AT),
    );
    expect(await exists(`emailDoorRequests/${old.id}`)).toBe(false);
  });

  it("deletes sign-ups, alert subscriptions and sign-in links on account deletion", async () => {
    const store = firestoreDoorStore(db);
    const sent = await store.create(
      {
        email: "reach-eve@example.org",
        intent: { kind: "cohortInterest", payload: { name: "Eve" } },
        returnTo: "/tuesday",
      },
      new Date(AT),
    );
    const used = await store.create(
      {
        email: "reach-eve@example.org",
        intent: { kind: "account", payload: null },
        returnTo: "/jobs",
      },
      new Date(AT),
    );
    await store.claim(
      used.id,
      "reach-eve@example.org",
      "reach-eve",
      new Date(AT),
    );
    await store.finish(used.id, "reach-eve");
    expect(
      (await db.doc(`emailDoorRequests/${used.id}`).get()).get("email"),
    ).toBe(null);
    await db
      .doc("cohortInterest/ci_reach_eve")
      .set({ email: "reach-eve@example.org", status: "active" });
    await db
      .doc("alertEmailSubscriptions/reach-eve")
      .set({ email: "reach-eve@example.org", status: "active" });
    await db
      .doc("cohortInterest/ci_reach_other")
      .set({ email: "reach-other@example.org", status: "active" });

    await expect(
      deleteEmailRecordsOf(db, "reach-eve@example.org", "reach-eve"),
    ).resolves.toBe(4);

    expect(await exists(`emailDoorRequests/${sent.id}`)).toBe(false);
    expect(await exists(`emailDoorRequests/${used.id}`)).toBe(false);
    expect(await exists("cohortInterest/ci_reach_eve")).toBe(false);
    expect(await exists("alertEmailSubscriptions/reach-eve")).toBe(false);
    expect(await exists("cohortInterest/ci_reach_other")).toBe(true);
  });
});
