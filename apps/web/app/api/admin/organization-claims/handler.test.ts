import { describe, expect, it, vi } from "vitest";

import type { OrganizationClaimRequestStore } from "@/organizations/claimRequests";
import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "@/organizationRecord/testFixtures";

import {
  createListOrganizationClaimsHandler,
  createReviewOrganizationClaimHandler,
} from "./handler";

const claim = {
  schemaVersion: 1 as const,
  id: "claim-one",
  organizationId: "organization:one",
  organizationSlug: "one-organization",
  organizationRevision: 0,
  claimantSubjectId: "person:claimant",
  claimantEmail: "claimant@example.org",
  claimantEmailVerified: true as const,
  reason: "I maintain the official Organization website.",
  evidenceUrls: ["https://organization.example/team"],
  status: "pending" as const,
  createdAt: "2026-09-03T12:00:00.000Z",
  updatedAt: "2026-09-03T12:00:00.000Z",
  reviewedAt: null,
  reviewedBy: null,
  reviewReason: null,
  revision: 1,
  postings: [],
};

function store(): OrganizationClaimRequestStore {
  return {
    createPending: vi.fn(),
    get: vi.fn(),
    getForSubject: vi.fn(),
    getPendingForSubject: vi.fn(),
    listPending: vi.fn().mockResolvedValue([claim]),
    listForSubject: vi.fn().mockResolvedValue([]),
    review: vi.fn().mockResolvedValue({
      request: { ...claim, status: "approved" },
      organization: organizationRecordFixture({ stewardship: "stewarded" }),
      grant: organizationGrantFixture({
        id: "grant:claim-one",
        subjectId: claim.claimantSubjectId,
        role: "steward",
      }),
      changed: true,
    }),
  };
}

describe("Organization claim admin handlers", () => {
  it("does not disclose pending claims to a non-admin", async () => {
    const claims = store();
    const list = createListOrganizationClaimsHandler({
      authenticate: vi.fn().mockResolvedValue(null),
      store: claims,
    });

    const response = await list(new Request("https://example.test"));

    expect(response.status).toBe(401);
    expect(claims.listPending).not.toHaveBeenCalled();
  });

  it("lists only safe review fields for an authenticated admin", async () => {
    const claims = store();
    const list = createListOrganizationClaimsHandler({
      authenticate: vi.fn().mockResolvedValue({ uid: "admin:one" }),
      store: claims,
    });

    const response = await list(new Request("https://example.test"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.claims[0]).toMatchObject({
      id: claim.id,
      claimantEmail: claim.claimantEmail,
      status: "pending",
    });
    expect(body.claims[0]).not.toHaveProperty("claimantSubjectId");
  });

  it("attributes approval to the authenticated admin and requires a reason", async () => {
    const claims = store();
    const joinTeam = vi
      .fn()
      .mockResolvedValue({ teamId: "team:one", started: true });
    const review = createReviewOrganizationClaimHandler({
      authenticate: vi.fn().mockResolvedValue({ uid: "admin:one" }),
      store: claims,
      now: () => new Date("2026-09-03T14:00:00.000Z"),
      joinTeam,
    });

    const invalid = await review(
      new Request("https://example.test", {
        method: "POST",
        body: JSON.stringify({ decision: "approve", reason: "" }),
      }),
      claim.id,
    );
    expect(invalid.status).toBe(400);
    expect(claims.review).not.toHaveBeenCalled();

    const response = await review(
      new Request("https://example.test", {
        method: "POST",
        body: JSON.stringify({
          decision: "approve",
          reason: "Official domain and staff identity verified.",
        }),
      }),
      claim.id,
    );

    expect(response.status).toBe(200);
    expect(claims.review).toHaveBeenCalledWith({
      requestId: claim.id,
      reviewerId: "admin:one",
      decision: "approve",
      reason: "Official domain and staff identity verified.",
      now: new Date("2026-09-03T14:00:00.000Z"),
    });
    expect(await response.json()).toMatchObject({
      ok: true,
      grant: { role: "steward", status: "active" },
      organization: { stewardship: "stewarded" },
    });
    // The person the approval names lands on the Organization's team.
    const organization = organizationRecordFixture({
      stewardship: "stewarded",
    });
    expect(joinTeam).toHaveBeenCalledWith({
      organizationId: organization.id,
      name: organization.displayName,
      uid: claim.claimantSubjectId,
    });
  });
});
