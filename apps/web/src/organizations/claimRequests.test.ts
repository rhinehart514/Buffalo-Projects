import { describe, expect, it } from "vitest";

import type { DocumentData, Firestore } from "firebase-admin/firestore";

import {
  createOrganizationClaimRequestStore,
  organizationClaimRequestId,
} from "./claimRequests";
import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "./testFixtures";
import { authorizeOrganizationOperation } from "./policy";

interface StoredDocument {
  readonly id: string;
  readonly data: DocumentData;
}

function fakeFirestore() {
  const documents = new Map<string, StoredDocument>();
  const documentReference = (path: string, id: string) => ({
    id,
    path,
    get: async () => {
      const document = documents.get(path);
      return {
        id,
        exists: Boolean(document),
        data: () => document?.data,
      };
    },
    collection: (name: string) => collectionReference(`${path}/${name}`),
  });
  const collectionReference = (
    path: string,
    filters: readonly { field: string; value: string }[] = [],
  ) => ({
    doc: (id: string) => documentReference(`${path}/${id}`, id),
    where: (field: string, _operator: string, value: string) =>
      collectionReference(path, [...filters, { field, value }]),
    orderBy: () => collectionReference(path, filters),
    limit: () => collectionReference(path, filters),
    get: async () => ({
      docs: [...documents.entries()]
        .filter(
          ([key, document]) =>
            key.startsWith(`${path}/`) &&
            !key.slice(path.length + 1).includes("/") &&
            filters.every(({ field, value }) => document.data[field] === value),
        )
        .map(([, document]) => ({
          id: document.id,
          exists: true,
          data: () => document.data,
        })),
    }),
  });
  const implementation = {
    collection: (collection: string) => collectionReference(collection),
    runTransaction: async (callback: (transaction: unknown) => unknown) => {
      const transaction = {
        get: async <T>(ref: { get: () => Promise<T> }) => ref.get(),
        create: (ref: { path: string; id: string }, data: DocumentData) => {
          documents.set(ref.path, { id: ref.id, data });
        },
        set: (ref: { path: string; id: string }, data: DocumentData) => {
          documents.set(ref.path, { id: ref.id, data });
        },
        update: (ref: { path: string; id: string }, data: DocumentData) => {
          documents.set(ref.path, { id: ref.id, data });
        },
      };
      return callback(transaction);
    },
  };
  // SAFETY: The store test exercises only collection/doc/get and runTransaction/create, all implemented above.
  const db = implementation as Firestore;
  return { db, documents };
}

describe("Organization claim request store", () => {
  it("uses a stable subject/resource key and idempotently keeps one pending request", async () => {
    const { db, documents } = fakeFirestore();
    const store = createOrganizationClaimRequestStore(db);
    const input = {
      organizationId: "organization:test",
      organizationSlug: "test-organization",
      organizationRevision: 0,
      organization: organizationRecordFixture({
        id: "organization:test",
        slug: "test-organization",
        stewardship: "unclaimed",
        revision: 0,
      }),
      claimantSubjectId: "person-1",
      claimantEmail: "person@example.org",
      reason: "I represent and maintain this Organization",
      evidenceUrls: ["https://example.org/about"],
      now: "2026-09-02T12:30:00.000Z",
    } as const;

    const first = await store.createPending(input);
    const second = await store.createPending(input);

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.request.id).toBe(
      organizationClaimRequestId("organization:test", "person-1"),
    );
    expect(
      [...documents.values()].filter((document) =>
        document.id.startsWith("claim-"),
      ),
    ).toHaveLength(1);
    expect(
      documents.get("organizationsV2/organization:test")?.data["stewardship"],
    ).toBe("pending");
    expect([...documents.values()][0]?.data).not.toHaveProperty("grant");
    expect(first.request.claimantEmailVerified).toBe(true);
  });

  it("queues a second claimant while the first claim is pending", async () => {
    const { db, documents } = fakeFirestore();
    const store = createOrganizationClaimRequestStore(db);
    const organization = organizationRecordFixture({
      id: "organization:test",
      slug: "test-organization",
      stewardship: "unclaimed",
      revision: 0,
    });
    const base = {
      organizationId: "organization:test",
      organizationSlug: "test-organization",
      organizationRevision: 0,
      organization,
      claimantSubjectId: "person-1",
      claimantEmail: "first@example.org",
      reason: "I maintain the official site",
      evidenceUrls: [],
      now: "2026-09-02T12:30:00.000Z",
    };
    await store.createPending(base);
    const pending = documents.get("organizationsV2/organization:test")!.data;
    const second = await store.createPending({
      ...base,
      organizationRevision: 1,
      organization: pending as typeof organization,
      claimantSubjectId: "person-2",
      claimantEmail: "second@example.org",
    });
    expect(second.created).toBe(true);
    expect(second.request.claimantSubjectId).toBe("person-2");
    expect(
      documents.get("organizationsV2/organization:test")?.data["revision"],
    ).toBe(1);
  });

  it("does not allow a reviewed request to be silently replaced", async () => {
    const { db, documents } = fakeFirestore();
    const store = createOrganizationClaimRequestStore(db);
    const input = {
      organizationId: "organization:test",
      organizationSlug: "test-organization",
      organizationRevision: 0,
      organization: organizationRecordFixture({
        id: "organization:test",
        slug: "test-organization",
        stewardship: "unclaimed",
        revision: 0,
      }),
      claimantSubjectId: "person-1",
      claimantEmail: "person@example.org",
      reason: "I represent and maintain this Organization",
      evidenceUrls: [],
      now: "2026-09-02T12:30:00.000Z",
    } as const;
    const first = await store.createPending(input);
    const reviewed = {
      ...first.request,
      status: "approved" as const,
      reviewedAt: "2026-09-02T13:00:00.000Z",
      reviewedBy: "reviewer-1",
      updatedAt: "2026-09-02T13:00:00.000Z",
      revision: 2,
    };
    const path = `organizationClaimRequestsV1/${first.request.id}`;
    documents.set(path, { id: first.request.id, data: reviewed });

    await expect(
      store.getForSubject("organization:test", "person-1"),
    ).resolves.toMatchObject({ status: "approved" });
    await expect(
      store.getPendingForSubject("organization:test", "person-1"),
    ).resolves.toBeNull();
    await expect(store.createPending(input)).rejects.toMatchObject({
      code: "already_exists",
    });
  });

  it("does not hydrate a source-backed record over another Organization's slug reservation", async () => {
    const { db, documents } = fakeFirestore();
    const store = createOrganizationClaimRequestStore(db);
    documents.set("organizationSlugClaims/test-organization", {
      id: "test-organization",
      data: {
        organizationId: "organization:other",
        claimedAt: "2026-09-01T00:00:00.000Z",
      },
    });

    await expect(
      store.createPending({
        organizationId: "organization:test",
        organizationSlug: "test-organization",
        organizationRevision: 0,
        organization: organizationRecordFixture({
          id: "organization:test",
          slug: "test-organization",
          stewardship: "unclaimed",
          revision: 0,
        }),
        claimantSubjectId: "person-1",
        claimantEmail: "person@example.org",
        reason: "I maintain the official site.",
        evidenceUrls: [],
        now: "2026-09-02T12:30:00.000Z",
      }),
    ).rejects.toMatchObject({ code: "conflict" });

    expect(documents.has("organizationsV2/organization:test")).toBe(false);
    expect(
      documents.get("organizationSlugClaims/test-organization")?.data[
        "organizationId"
      ],
    ).toBe("organization:other");
  });

  it("atomically approves a pending request with an attributable owner grant", async () => {
    const { db, documents } = fakeFirestore();
    const store = createOrganizationClaimRequestStore(db);
    const input = {
      organizationId: "organization:test",
      organizationSlug: "test-organization",
      organizationRevision: 0,
      organization: organizationRecordFixture({
        id: "organization:test",
        slug: "test-organization",
        stewardship: "unclaimed",
        revision: 0,
      }),
      claimantSubjectId: "person-1",
      claimantEmail: "person@example.org",
      reason: "I maintain the official Organization website.",
      evidenceUrls: ["https://example.org/team"],
      now: "2026-09-02T12:30:00.000Z",
    } as const;
    const pending = await store.createPending(input);

    const approved = await store.review({
      requestId: pending.request.id,
      reviewerId: "admin-1",
      decision: "approve",
      reason: "Official domain and staff identity verified.",
      now: "2026-09-02T13:00:00.000Z",
    });
    const repeated = await store.review({
      requestId: pending.request.id,
      reviewerId: "admin-1",
      decision: "approve",
      reason: "Official domain and staff identity verified.",
      now: "2026-09-02T13:00:00.000Z",
    });

    expect(approved.changed).toBe(true);
    expect(approved.request).toMatchObject({
      status: "approved",
      reviewedBy: "admin-1",
      reviewReason: "Official domain and staff identity verified.",
    });
    expect(approved.organization.stewardship).toBe("stewarded");
    expect(approved.grant).toMatchObject({
      subjectId: "person-1",
      role: "owner",
      issuerId: "admin-1",
      status: "active",
    });
    expect(repeated.changed).toBe(false);
    expect(repeated.grant).toEqual(approved.grant);
    expect(approved.organization.revision).toBe(2);
    expect(
      documents.get(
        `organizationsV2/organization:test/revisions/revision-2-${pending.request.id}`,
      )?.data["reason"],
    ).toContain("owner");
    expect(
      documents.get(
        `organizationsV2/organization:test/grants/grant:${pending.request.id}`,
      )?.data["status"],
    ).toBe("active");
  });

  it("rejects a request without creating a grant and reopens stewardship", async () => {
    const { db, documents } = fakeFirestore();
    const store = createOrganizationClaimRequestStore(db);
    const input = {
      organizationId: "organization:test",
      organizationSlug: "test-organization",
      organizationRevision: 0,
      organization: organizationRecordFixture({
        id: "organization:test",
        slug: "test-organization",
        stewardship: "unclaimed",
        revision: 0,
      }),
      claimantSubjectId: "person-1",
      claimantEmail: "person@example.org",
      reason: "I maintain the official Organization website.",
      evidenceUrls: [],
      now: "2026-09-02T12:30:00.000Z",
    } as const;
    const pending = await store.createPending(input);

    const rejected = await store.review({
      requestId: pending.request.id,
      reviewerId: "admin-1",
      decision: "reject",
      reason: "Evidence did not establish authority.",
      now: "2026-09-02T13:00:00.000Z",
    });

    expect(rejected.request.status).toBe("rejected");
    expect(rejected.organization.stewardship).toBe("unclaimed");
    expect(rejected.grant).toBeNull();
    expect(
      [...documents.keys()].some((path) => path.includes("/grants/")),
    ).toBe(false);
  });
});

describe("claim review ownership and competing requests", () => {
  async function pendingClaims() {
    const fixture = fakeFirestore();
    const store = createOrganizationClaimRequestStore(fixture.db);
    const organization = organizationRecordFixture({
      id: "organization:test",
      slug: "test-organization",
      stewardship: "unclaimed",
    });
    const input = {
      organizationId: organization.id,
      organizationSlug: organization.slug,
      organizationRevision: 0,
      organization,
      claimantSubjectId: "person-1",
      claimantEmail: "first@example.org",
      reason: "I maintain this organization.",
      evidenceUrls: [],
      now: "2026-09-02T12:30:00.000Z",
    };
    const first = await store.createPending(input);
    const second = await store.createPending({
      ...input,
      organizationRevision: 1,
      organization: { ...organization, revision: 1, stewardship: "pending" },
      claimantSubjectId: "person-2",
      claimantEmail: "second@example.org",
    });
    return { ...fixture, store, first: first.request, second: second.request };
  }
  const review = (
    requestId: string,
    decision: "approve" | "reject" = "approve",
  ) => ({
    requestId,
    decision,
    reviewerId: "admin-1",
    reason: "Verified authority.",
    now: "2026-09-02T13:00:00.000Z",
  });
  it("approves queued claimants as owner then steward and preserves both on retry", async () => {
    const { store, first, second, documents } = await pendingClaims();
    expect((await store.review(review(first.id))).grant?.role).toBe("owner");
    const approved = await store.review(review(second.id));
    expect(approved.grant?.role).toBe("steward");
    expect(
      documents.get(
        `organizationsV2/organization:test/revisions/revision-3-${second.id}`,
      )?.data["reason"],
    ).toContain("steward");
    const repeated = await store.review(review(second.id));
    expect(repeated.changed).toBe(false);
    expect(repeated.grant).toEqual(approved.grant);
  });
  it.each(["owner", "steward", "viewer"] as const)(
    "reuses an invited claimant's %s grant, preserving ownership and approving stewardship",
    async (role) => {
      const { store, first, second, documents } = await pendingClaims();
      await store.review(review(first.id));
      const invited = organizationGrantFixture({
        id: "person-invited",
        organizationId: "organization:test",
        subjectId: second.claimantSubjectId,
        role,
      });
      const invitedPath =
        "organizationsV2/organization:test/grants/person-invited";
      documents.set(invitedPath, { id: invited.id, data: invited });
      const approved = await store.review(review(second.id));
      const approvedRole = role === "owner" ? "owner" : "steward";
      expect(approved.grant).toMatchObject({
        id: invited.id,
        role: approvedRole,
      });
      expect(documents.get(invitedPath)?.data).toEqual(approved.grant);
      expect(approved.grant?.revision).toBe(
        invited.revision + (role === "viewer" ? 1 : 0),
      );
      expect(
        documents.has(
          `organizationsV2/organization:test/grants/grant:${second.id}`,
        ),
      ).toBe(false);
      const repeated = await store.review(review(second.id));
      expect(repeated.changed).toBe(false);
      expect(repeated.grant).toEqual(approved.grant);
      expect(
        authorizeOrganizationOperation({
          actor: { subjectId: second.claimantSubjectId, kind: "person" },
          organizationId: "organization:test",
          grants: approved.grant ? [approved.grant] : [],
          operation: "manage-grants",
          now: review(second.id).now,
        }).allowed,
      ).toBe(role === "owner");
    },
  );
  it.each([
    { status: "revoked" as const },
    { revokedAt: "2026-09-02T12:00:00.000Z" },
    { expiresAt: "2026-09-02T13:00:00.000Z" },
    { effectiveAt: "2026-09-03T00:00:00.000Z" },
    { role: "steward" as const },
    { organizationId: "organization:other" },
  ])(
    "ignores an owner grant that is not active for this resource: %j",
    async (overrides) => {
      const { store, first, documents } = await pendingClaims();
      documents.set("organizationsV2/organization:test/grants/old-owner", {
        id: "old-owner",
        data: organizationGrantFixture({
          id: "old-owner",
          organizationId: "organization:test",
          ...overrides,
        }),
      });
      expect((await store.review(review(first.id))).grant?.role).toBe("owner");
    },
  );
  it("checks for an owner added after submission at approval time", async () => {
    const { store, first, documents } = await pendingClaims();
    documents.set("organizationsV2/organization:test/grants/existing-owner", {
      id: "existing-owner",
      data: organizationGrantFixture({
        id: "existing-owner",
        organizationId: "organization:test",
      }),
    });
    expect((await store.review(review(first.id))).grant?.role).toBe("steward");
  });
  it("keeps stewardship pending until the last pending claim is rejected", async () => {
    const { store, first, second, documents } = await pendingClaims();
    // Another organization's pending request must not keep this organization pending.
    documents.set("organizationClaimRequestsV1/claim-unrelated", {
      id: "claim-unrelated",
      data: { ...first, id: "claim-unrelated", organizationId: "other" },
    });
    expect(
      (await store.review(review(first.id, "reject"))).organization.stewardship,
    ).toBe("pending");
    expect(
      (await store.review(review(second.id, "reject"))).organization
        .stewardship,
    ).toBe("unclaimed");
    expect((await store.review(review(second.id, "reject"))).changed).toBe(
      false,
    );
  });
  it("keeps an approved organization stewarded when a competing request is rejected", async () => {
    const { store, first, second } = await pendingClaims();
    await store.review(review(first.id));
    expect(
      (await store.review(review(second.id, "reject"))).organization
        .stewardship,
    ).toBe("stewarded");
  });
});

describe("withdrawing a claim", () => {
  const organization = organizationRecordFixture({
    id: "organization:test",
    slug: "test-organization",
    stewardship: "unclaimed",
    revision: 0,
  });
  const claim = {
    organizationId: "organization:test",
    organizationSlug: "test-organization",
    organizationRevision: 0,
    organization,
    claimantSubjectId: "requester",
    claimantEmail: "requester@example.org",
    reason: "I run the front desk",
    evidenceUrls: [],
    now: "2026-09-02T12:30:00.000Z",
  } as const;
  const stewardship = (documents: Map<string, { data: DocumentData }>) =>
    documents.get("organizationsV2/organization:test")?.data["stewardship"];

  it("lets the requester take back a pending claim, reopens the page, and lets them ask again", async () => {
    const { db, documents } = fakeFirestore();
    const store = createOrganizationClaimRequestStore(db);
    await store.createPending(claim);
    expect(stewardship(documents)).toBe("pending");

    const withdrawn = await store.withdraw({
      organizationId: "organization:test",
      subjectId: "requester",
      now: "2026-09-02T13:00:00.000Z",
    });

    expect(withdrawn.status).toBe("withdrawn");
    expect(stewardship(documents)).toBe("unclaimed");
    const again = await store.createPending({
      ...claim,
      organizationRevision: 2,
    });
    expect(again.created).toBe(true);
    expect(again.request.status).toBe("pending");
    expect(stewardship(documents)).toBe("pending");
  });

  it.each([["another person"], ["an admin"]])(
    "never lets %s withdraw someone else's claim",
    async (who) => {
      const { db, documents } = fakeFirestore();
      const store = createOrganizationClaimRequestStore(db);
      await store.createPending(claim);

      await expect(
        store.withdraw({ organizationId: "organization:test", subjectId: who }),
      ).rejects.toMatchObject({ code: "unavailable" });
      expect(
        (await store.getForSubject("organization:test", "requester"))?.status,
      ).toBe("pending");
      expect(stewardship(documents)).toBe("pending");
    },
  );

  it("keeps the page pending while another claim still waits", async () => {
    const { db, documents } = fakeFirestore();
    const store = createOrganizationClaimRequestStore(db);
    await store.createPending(claim);
    await store.createPending({
      ...claim,
      organizationRevision: 1,
      claimantSubjectId: "second",
      claimantEmail: "second@example.org",
    });

    await store.withdraw({
      organizationId: "organization:test",
      subjectId: "requester",
    });

    expect(stewardship(documents)).toBe("pending");
  });

  it("can't withdraw a claim a reviewer already decided", async () => {
    const { db } = fakeFirestore();
    const store = createOrganizationClaimRequestStore(db);
    const { request } = await store.createPending(claim);
    await store.review({
      requestId: request.id,
      reviewerId: "admin",
      decision: "approve",
      reason: "Confirmed on the staff page",
    });

    await expect(
      store.withdraw({
        organizationId: "organization:test",
        subjectId: "requester",
      }),
    ).rejects.toMatchObject({ code: "conflict" });
  });
});
