import { afterEach, describe, expect, it, vi } from "vitest";

import * as claimRequests from "@/organizations/claimRequests";
import type { OrganizationClaimRequestStore } from "@/organizations/claimRequests";
import { adminAuth } from "@/services/firebaseAdmin";

const claim = {
  schemaVersion: 1 as const,
  id: "claim-one",
  organizationId: "organization:one",
  organizationSlug: "one-organization",
  organizationRevision: 0,
  claimantSubjectId: "person:claimant",
  claimantEmail: "claimant@example.org",
  claimantEmailVerified: true as const,
  reason: "I maintain the official website.",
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

const store: OrganizationClaimRequestStore = {
  createPending: vi.fn(),
  get: vi.fn(),
  getForSubject: vi.fn(),
  getPendingForSubject: vi.fn(),
  listPending: vi.fn().mockResolvedValue([claim]),
  listForSubject: vi.fn().mockResolvedValue([]),
  review: vi.fn(),
};
vi.spyOn(claimRequests, "createOrganizationClaimRequestStore").mockReturnValue(
  store,
);
const { GET } = await import("./route");

function request(authorized = true) {
  return new Request(
    "https://buffaloprojects.com/api/admin/organization-claims",
    {
      headers: authorized ? { Authorization: "Bearer token" } : {},
    },
  );
}

afterEach(() => Reflect.deleteProperty(adminAuth, "verifyIdToken"));

describe("GET /api/admin/organization-claims", () => {
  it("rejects anonymous requests before reading pending claims", async () => {
    const response = await GET(request(false));
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
    expect(store.listPending).not.toHaveBeenCalled();
  });

  it("returns only the safe pending claim projection to an admin", async () => {
    Object.defineProperty(adminAuth, "verifyIdToken", {
      configurable: true,
      value: vi.fn().mockResolvedValue({ uid: "admin-1", admin: true }),
    });
    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const body = await response.json();
    expect(body.claims[0]).toMatchObject({
      id: claim.id,
      claimantEmail: claim.claimantEmail,
    });
    expect(body.claims[0]).not.toHaveProperty("claimantSubjectId");
    expect(store.listPending).toHaveBeenCalledWith(100);
  });
});
