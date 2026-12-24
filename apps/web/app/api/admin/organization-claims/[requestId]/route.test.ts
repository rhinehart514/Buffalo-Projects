import { afterEach, describe, expect, it, vi } from "vitest";

import * as claimRequests from "@/organizations/claimRequests";
import type { OrganizationClaimRequestStore } from "@/organizations/claimRequests";
import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "@/organizationRecord/testFixtures";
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
  listPending: vi.fn(),
  listForSubject: vi.fn(),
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
vi.spyOn(claimRequests, "createOrganizationClaimRequestStore").mockReturnValue(
  store,
);
const { POST } = await import("./route");
const context = { params: Promise.resolve({ requestId: "claim-one" }) };

function request(body: string, authorized = true) {
  return new Request(
    "https://buffaloprojects.com/api/admin/organization-claims/claim-one",
    {
      method: "POST",
      headers: authorized ? { Authorization: "Bearer token" } : {},
      body,
    },
  );
}

afterEach(() => Reflect.deleteProperty(adminAuth, "verifyIdToken"));

describe("POST /api/admin/organization-claims/[requestId]", () => {
  it("rejects anonymous requests before reviewing", async () => {
    const response = await POST(
      request('{"decision":"approve","reason":"Verified"}', false),
      context,
    );
    expect(response.status).toBe(401);
    expect(store.review).not.toHaveBeenCalled();
  });

  it("requires a reason and attributes a valid decision to the admin", async () => {
    Object.defineProperty(adminAuth, "verifyIdToken", {
      configurable: true,
      value: vi.fn().mockResolvedValue({ uid: "admin-1", admin: true }),
    });
    const invalid = await POST(
      request('{"decision":"approve","reason":""}'),
      context,
    );
    expect(invalid.status).toBe(400);
    expect(store.review).not.toHaveBeenCalled();

    const response = await POST(
      request('{"decision":"approve","reason":"Official site verified"}'),
      context,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      claim: { id: "claim-one", status: "approved" },
      organization: { stewardship: "stewarded" },
      grant: { role: "steward" },
      changed: true,
    });
    expect(store.review).toHaveBeenCalledWith(
      expect.objectContaining({
        requestId: "claim-one",
        reviewerId: "admin-1",
        decision: "approve",
        reason: "Official site verified",
      }),
    );
  });
});
