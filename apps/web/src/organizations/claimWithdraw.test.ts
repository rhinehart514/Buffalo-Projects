import { describe, expect, it } from "vitest";

import {
  createOrganizationClaimRequestStore,
  FORMER_CLAIMANT_ACTOR,
  organizationClaimRequestId,
  OrganizationClaimRequestError,
} from "./claimRequests";
import { organizationRecordFixture } from "@/organizationRecord/testFixtures";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const ORG = "organization:test";
const ORG_PATH = `organizationsV2/${ORG}`;
const AT = "2026-09-02T12:30:00.000Z";

function claimPath(subjectId: string) {
  return `organizationClaimRequestsV1/${organizationClaimRequestId(ORG, subjectId)}`;
}

function setup() {
  const fixture = createFirestoreFixture();
  const store = createOrganizationClaimRequestStore(fixture.db);
  const ask = (subjectId: string, revision = 0) =>
    store.createPending({
      organizationId: ORG,
      organizationSlug: "test-organization",
      organizationRevision: revision,
      organization: organizationRecordFixture({
        id: ORG,
        slug: "test-organization",
        stewardship: "unclaimed",
        revision: 0,
      }),
      claimantSubjectId: subjectId,
      claimantEmail: `${subjectId}@example.org`,
      reason: "I look after this page",
      evidenceUrls: [],
      now: AT,
    });
  return { fixture, store, ask };
}

async function rejectsWith(work: Promise<unknown>, code: string) {
  await expect(work).rejects.toBeInstanceOf(OrganizationClaimRequestError);
  await expect(work).rejects.toMatchObject({ code });
}

describe("withdrawing an Organization request", () => {
  it("deletes the person's own pending request, reopens the page and names nobody in its change log", async () => {
    const { fixture, store, ask } = setup();
    await ask("person-1");
    expect(fixture.values.get(ORG_PATH)?.["stewardship"]).toBe("pending");

    await store.withdraw({
      organizationId: ORG,
      subjectId: "person-1",
      now: AT,
    });

    expect(fixture.values.has(claimPath("person-1"))).toBe(false);
    expect(fixture.values.get(ORG_PATH)).toMatchObject({
      stewardship: "unclaimed",
      revision: 2,
    });
    const entries = [...fixture.values.entries()].filter(([path]) =>
      path.startsWith(`${ORG_PATH}/revisions/`),
    );
    expect(entries.map(([, data]) => data["reason"])).toEqual(
      expect.arrayContaining([
        "Stewardship request submitted for review",
        "Stewardship request withdrawn",
      ]),
    );
    expect(entries.map(([, data]) => data["actorId"])).toEqual([
      FORMER_CLAIMANT_ACTOR,
      FORMER_CLAIMANT_ACTOR,
    ]);
    expect(JSON.stringify([...fixture.values.values()])).not.toContain(
      "person-1",
    );
    // With it gone, the same person can ask again.
    await expect(ask("person-1", 2)).resolves.toMatchObject({ created: true });
  });

  it("only reaches the caller's own request: someone else's stays untouched", async () => {
    const { fixture, store, ask } = setup();
    await ask("person-1");
    const before = fixture.values.get(claimPath("person-1"));

    await rejectsWith(
      store.withdraw({ organizationId: ORG, subjectId: "person-2", now: AT }),
      "unavailable",
    );

    expect(fixture.values.get(claimPath("person-1"))).toEqual(before);
    expect(fixture.values.get(ORG_PATH)?.["stewardship"]).toBe("pending");
  });

  it("refuses a request that was already answered", async () => {
    const { fixture, store, ask } = setup();
    await ask("person-1");
    await store.review({
      requestId: organizationClaimRequestId(ORG, "person-1"),
      reviewerId: "reviewer-1",
      decision: "reject",
      reason: "Could not confirm",
      now: AT,
    });

    await rejectsWith(
      store.withdraw({ organizationId: ORG, subjectId: "person-1", now: AT }),
      "conflict",
    );
    expect(fixture.values.get(claimPath("person-1"))?.["status"]).toBe(
      "rejected",
    );
  });

  it("keeps the page waiting while someone else's request is still pending", async () => {
    const { fixture, store, ask } = setup();
    await ask("person-1");
    await ask("person-2", 1);

    await store.withdraw({
      organizationId: ORG,
      subjectId: "person-1",
      now: AT,
    });

    expect(fixture.values.has(claimPath("person-1"))).toBe(false);
    expect(fixture.values.get(claimPath("person-2"))?.["status"]).toBe(
      "pending",
    );
    expect(fixture.values.get(ORG_PATH)?.["stewardship"]).toBe("pending");
  });

  it("takes away a page that only existed because of the request", async () => {
    const { fixture, store } = setup();
    await store.createPending({
      organizationId: ORG,
      organizationSlug: "test-organization",
      organizationRevision: 0,
      organization: organizationRecordFixture({
        id: ORG,
        slug: "test-organization",
        identityState: "provisional",
        lifecycle: "inactive",
        stewardship: "unclaimed",
        revision: 0,
      }),
      claimantSubjectId: "person-1",
      claimantEmail: "person-1@example.org",
      reason: "Add organization: Test",
      evidenceUrls: [],
      now: AT,
    });

    await store.withdraw({
      organizationId: ORG,
      subjectId: "person-1",
      now: AT,
    });

    expect(
      [...fixture.values.keys()].filter(
        (path) =>
          path.startsWith(ORG_PATH) ||
          path.startsWith("organizationSlugClaims/") ||
          path.startsWith("organizationClaimRequestsV1/"),
      ),
    ).toEqual([]);
  });
});

describe("forgetting a deleted account's Organization requests", () => {
  it("withdraws the pending one, deletes the answered one and leaves others' alone", async () => {
    const { fixture, store, ask } = setup();
    await ask("person-1");
    await ask("person-2", 1);
    const other = `organizationsV2/organization:other`;
    fixture.seed(`organizationClaimRequestsV1/claim-elsewhere`, {
      claimantSubjectId: "person-1",
      organizationId: "organization:other",
      status: "approved",
    });
    fixture.seed(`${other}/revisions/r1`, {
      requestId: "claim-elsewhere",
      actorId: "reviewer-1",
    });

    await expect(store.forgetSubject("person-1", AT)).resolves.toEqual({
      requestsDeleted: 2,
    });

    expect(fixture.values.has(claimPath("person-1"))).toBe(false);
    expect(
      fixture.values.has("organizationClaimRequestsV1/claim-elsewhere"),
    ).toBe(false);
    expect(fixture.values.get(claimPath("person-2"))?.["status"]).toBe(
      "pending",
    );
    expect(fixture.values.get(`${other}/revisions/r1`)).toEqual({
      requestId: "claim-elsewhere",
      actorId: "reviewer-1",
    });
    expect(
      [...fixture.values.entries()]
        .filter(([path]) => path.startsWith(`${ORG_PATH}/revisions/`))
        .map(([, data]) => data["actorId"]),
    ).not.toContain("person-1");
  });
});
