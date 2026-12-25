import { describe, expect, it, vi } from "vitest";

import type { OrganizationPublicProjectionV1 } from "@/organizationRecord/contracts";
import type { OrganizationClaimRequestStore } from "@/organizations/claimRequests";

import {
  createOrganizationClaimHandler,
  createOrganizationClaimStatusHandler,
  createOrganizationClaimWithdrawHandler,
} from "./handler";
import * as claimRoute from "./route";

import {
  createOrganizationClaimRequestStore,
  organizationClaimRequestId,
} from "@/organizations/claimRequests";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const projection: OrganizationPublicProjectionV1 = {
  schemaVersion: 1,
  projectionVersion: "1.0.0",
  generatedAt: "2026-09-02T12:00:00.000Z",
  organization: {
    id: "organization:test",
    slug: "test-organization",
    displayName: "Test Organization",
    aliases: [],
    identityState: "reviewed",
    lifecycle: "active",
    stewardship: "unclaimed",
    canonicalWebsite: "https://example.org",
    authoredDescription: null,
    authoredLinks: [],
    revision: 0,
  },
  jobs: [],
  events: [],
  sources: [
    {
      sourceId: "source:example",
      ownerName: "Example source",
      canonicalUrl: "https://example.org/about",
      observedAt: "2026-09-02T12:00:00.000Z",
      status: "observed",
    },
  ],
  observedLocations: [],
  corrections: {
    href: "/organizations/test-organization/corrections",
    note: "Source-backed correction path",
  },
};

const subject = {
  uid: "person-1",
  email: "person@example.org",
  emailVerified: true,
};

function request(body: unknown): Request {
  return new Request(
    "https://buffaloprojects.com/api/organizations/test-organization/claim",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    },
  );
}

type ClaimStoreMock = OrganizationClaimRequestStore & {
  createPending: ReturnType<typeof vi.fn>;
};

function storeMock(): ClaimStoreMock {
  const store = {
    createPending: vi.fn().mockResolvedValue({
      created: true,
      request: { id: "claim-1" },
    }),
    get: vi.fn(),
    getForSubject: vi.fn().mockResolvedValue(null),
    getPendingForSubject: vi.fn().mockResolvedValue(null),
    listPending: vi.fn().mockResolvedValue([]),
    listForSubject: vi.fn().mockResolvedValue([]),
    review: vi.fn(),
  };
  // SAFETY: Route tests exercise only the implemented claim-store methods above.
  return store as ClaimStoreMock;
}

function handler(store: OrganizationClaimRequestStore) {
  return createOrganizationClaimHandler({
    authenticate: vi.fn().mockResolvedValue(subject),
    findOrganization: vi.fn().mockResolvedValue({ found: true, projection }),
    rateLimit: async () => ({ allowed: true }),
    store,
    now: () => new Date("2026-09-02T12:30:00.000Z"),
  });
}

describe("claim route module contract", () => {
  it("keeps injectable factories out of Next's route module exports", () => {
    expect(claimRoute).not.toHaveProperty("createOrganizationClaimHandler");
    expect(claimRoute).not.toHaveProperty(
      "createOrganizationClaimStatusHandler",
    );
    expect(claimRoute).not.toHaveProperty(
      "createOrganizationClaimWithdrawHandler",
    );
    expect(claimRoute).toHaveProperty("DELETE");
  });
});

describe("POST /api/organizations/[idOrSlug]/claim", () => {
  it("requires a verified email and never calls the claim store otherwise", async () => {
    const store = storeMock();
    const post = createOrganizationClaimHandler({
      authenticate: vi.fn().mockResolvedValue({
        ...subject,
        emailVerified: false,
      }),
      store,
      rateLimit: async () => ({ allowed: true }),
    });

    const response = await post(
      request({
        schemaVersion: 1,
        expectedRevision: 0,
        reason: "I represent this Organization",
      }),
      "test-organization",
    );

    expect(response.status).toBe(403);
    expect(store.createPending).not.toHaveBeenCalled();
  });

  it("rejects identity fields and other unknown input before persistence", async () => {
    const store = storeMock();
    const post = handler(store);

    const response = await post(
      request({
        schemaVersion: 1,
        expectedRevision: 0,
        reason: "I represent this Organization",
        subjectId: "spoofed-subject",
      }),
      "test-organization",
    );

    expect(response.status).toBe(400);
    expect(store.createPending).not.toHaveBeenCalled();
  });

  it("persists a pending review without granting Organization access", async () => {
    const store = storeMock();
    const post = handler(store);

    const response = await post(
      request({
        schemaVersion: 1,
        expectedRevision: 0,
        reason:
          "I represent this Organization and maintain its public information",
        evidenceUrls: ["https://example.org/about"],
      }),
      "test-organization",
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      ok: true,
      status: "pending",
      requestId: "claim-1",
      message: expect.stringContaining("No Organization access was granted"),
    });
    expect(store.createPending).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "organization:test",
        claimantSubjectId: "person-1",
        claimantEmail: "person@example.org",
        organizationRevision: 0,
      }),
    );
  });

  it.each([
    ["person@example.org", "approved", 1],
    ["person@example.net", "pending", 0],
  ])("answers %s with %s", async (email, status, reviews) => {
    const store = storeMock();
    const joinTeam = vi.fn().mockResolvedValue(undefined);
    const post = createOrganizationClaimHandler({
      authenticate: vi.fn().mockResolvedValue({ ...subject, email }),
      findOrganization: vi.fn().mockResolvedValue({ found: true, projection }),
      rateLimit: async () => ({ allowed: true }),
      store,
      admitted: () => true,
      joinTeam,
      now: () => new Date("2026-09-02T12:30:00.000Z"),
    });
    const response = await post(
      request({ schemaVersion: 1, expectedRevision: 0, reason: "I work here" }),
      "test-organization",
    );
    expect(await response.json()).toMatchObject({ ok: true, status });
    expect(store.review).toHaveBeenCalledTimes(reviews);
    expect(joinTeam).toHaveBeenCalledTimes(reviews);
  });

  it("collapses a repeated pending submission into an idempotent response", async () => {
    const store = storeMock();
    store.createPending.mockResolvedValue({
      created: false,
      request: { id: "claim-existing" },
    });
    const post = handler(store);

    const response = await post(
      request({
        schemaVersion: 1,
        expectedRevision: 0,
        reason: "I represent this Organization",
      }),
      "test-organization",
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      ok: true,
      status: "pending",
      created: false,
      requestId: "claim-existing",
    });
  });

  it("requires the public projection revision the claimant reviewed", async () => {
    const store = storeMock();
    const post = handler(store);

    const response = await post(
      request({
        schemaVersion: 1,
        expectedRevision: 4,
        reason: "I represent this Organization",
      }),
      "test-organization",
    );

    expect(response.status).toBe(409);
    expect(store.createPending).not.toHaveBeenCalled();
  });

  it("returns only the current subject's pending status after reload", async () => {
    const store = storeMock();
    (store.getForSubject as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "claim-existing",
      status: "pending",
    });
    const getStatus = createOrganizationClaimStatusHandler({
      authenticate: vi.fn().mockResolvedValue(subject),
      findOrganization: vi.fn().mockResolvedValue({ found: true, projection }),
      rateLimit: async () => ({ allowed: true }),
      store,
    });

    const response = await getStatus(request({}), "test-organization");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      status: "pending",
      requestId: "claim-existing",
    });
    expect(store.getForSubject).toHaveBeenCalledWith(
      projection.organization.id,
      subject.uid,
    );
  });

  it("keeps a rejected request visible instead of reopening the claim form", async () => {
    const store = storeMock();
    (store.getForSubject as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "claim-rejected",
      status: "rejected",
    });
    const getStatus = createOrganizationClaimStatusHandler({
      authenticate: vi.fn().mockResolvedValue(subject),
      findOrganization: vi.fn().mockResolvedValue({ found: true, projection }),
      rateLimit: async () => ({ allowed: true }),
      store,
    });

    const response = await getStatus(request({}), "test-organization");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      status: "rejected",
      requestId: "claim-rejected",
    });
  });

  it("does not advertise a new request for an already stewarded record", async () => {
    const store = storeMock();
    const stewardedProjection = {
      ...projection,
      organization: {
        ...projection.organization,
        stewardship: "stewarded" as const,
      },
    };
    const getStatus = createOrganizationClaimStatusHandler({
      authenticate: vi.fn().mockResolvedValue(subject),
      findOrganization: vi
        .fn()
        .mockResolvedValue({ found: true, projection: stewardedProjection }),
      rateLimit: async () => ({ allowed: true }),
      store,
    });

    const response = await getStatus(request({}), "test-organization");

    expect(await response.json()).toEqual({
      ok: true,
      status: "unavailable",
    });
  });
});

describe("competing claimant status", () => {
  it("lets another claimant submit while stewardship is pending", async () => {
    const store = storeMock();
    const deps = {
      authenticate: vi.fn().mockResolvedValue(subject),
      findOrganization: vi.fn().mockResolvedValue({
        found: true,
        projection: {
          ...projection,
          organization: { ...projection.organization, stewardship: "pending" },
        },
      }),
      rateLimit: async () => ({ allowed: true }),
      store,
    };
    const status = await createOrganizationClaimStatusHandler(deps)(
      request({}),
      "test-organization",
    );
    expect(await status.json()).toEqual({ ok: true, status: "available" });
    const submitted = await createOrganizationClaimHandler(deps)(
      request({
        schemaVersion: 1,
        expectedRevision: 0,
        reason: "I also maintain this organization.",
      }),
      "test-organization",
    );
    expect(submitted.status).toBe(201);
    expect(store.createPending).toHaveBeenCalledOnce();
  });
});

describe("DELETE /api/organizations/[idOrSlug]/claim", () => {
  const claimPath = (uid: string) =>
    `organizationClaimRequestsV1/${organizationClaimRequestId(projection.organization.id, uid)}`;

  /** A real store on an in-memory Firestore, with person-1's request pending. */
  async function withPendingRequest() {
    const fixture = createFirestoreFixture();
    const store = createOrganizationClaimRequestStore(fixture.db);
    const post = handler(store);
    const sent = await post(
      request({
        schemaVersion: 1,
        expectedRevision: 0,
        reason: "I represent this Organization",
      }),
      "test-organization",
    );
    expect(sent.status).toBe(201);
    return { fixture, store };
  }

  function withdrawAs(
    store: OrganizationClaimRequestStore,
    caller: typeof subject | null,
  ) {
    return createOrganizationClaimWithdrawHandler({
      authenticate: vi.fn().mockResolvedValue(caller),
      findOrganization: vi.fn().mockResolvedValue({ found: true, projection }),
      rateLimit: async () => ({ allowed: true }),
      store,
      now: () => new Date("2026-09-02T13:00:00.000Z"),
    });
  }

  const deleteRequest = () =>
    new Request(
      "https://buffaloprojects.com/api/organizations/test-organization/claim",
      { method: "DELETE" },
    );

  it("requires a signed-in person", async () => {
    const { fixture, store } = await withPendingRequest();
    const response = await withdrawAs(store, null)(
      deleteRequest(),
      "test-organization",
    );
    expect(response.status).toBe(401);
    expect(fixture.values.has(claimPath("person-1"))).toBe(true);
  });

  it("lets the claimant withdraw their own pending request, which is deleted", async () => {
    const { fixture, store } = await withPendingRequest();
    const response = await withdrawAs(store, subject)(
      deleteRequest(),
      "test-organization",
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      status: "available",
    });
    expect(fixture.values.has(claimPath("person-1"))).toBe(false);
  });

  it("never lets anyone else withdraw it", async () => {
    const { fixture, store } = await withPendingRequest();
    const response = await withdrawAs(store, {
      uid: "person-2",
      email: "other@example.org",
      emailVerified: true,
    })(deleteRequest(), "test-organization");
    expect(response.status).toBe(404);
    expect(fixture.values.get(claimPath("person-1"))?.["status"]).toBe(
      "pending",
    );
  });

  it("refuses once the request was answered", async () => {
    const { fixture, store } = await withPendingRequest();
    await store.review({
      requestId: organizationClaimRequestId(
        projection.organization.id,
        "person-1",
      ),
      reviewerId: "reviewer-1",
      decision: "reject",
      reason: "Could not confirm",
    });
    const response = await withdrawAs(store, subject)(
      deleteRequest(),
      "test-organization",
    );
    expect(response.status).toBe(409);
    expect(fixture.values.get(claimPath("person-1"))?.["status"]).toBe(
      "rejected",
    );
  });
});
