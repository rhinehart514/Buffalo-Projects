// @vitest-environment node
import { describe, expect, it } from "vitest";

import { createClaimOutcomesHandler } from "./handler";

import type { FindOrganizationResult } from "@/organizations/capabilities";
import type { OrganizationClaimRequest } from "@/organizations/claimRequests";

const claim = (
  over: Partial<OrganizationClaimRequest>,
): OrganizationClaimRequest => ({
  schemaVersion: 1,
  id: "claim:1",
  organizationId: "org:lakeside",
  organizationSlug: "lakeside-robotics",
  organizationRevision: 2,
  claimantSubjectId: "person:sam",
  claimantEmail: "sam@gmail.com",
  claimantEmailVerified: true,
  reason: "Asked on the page",
  evidenceUrls: [],
  status: "pending",
  createdAt: "2026-11-17T15:00:00.000Z",
  updatedAt: "2026-11-17T15:00:00.000Z",
  reviewedAt: null,
  reviewedBy: null,
  reviewReason: null,
  revision: 1,
  ...over,
});

const found: FindOrganizationResult =
  // SAFETY: only the name is read.
  {
    found: true,
    projection: { organization: { displayName: "Lakeside Robotics" } },
  } as FindOrganizationResult;

describe("a claimant's outcomes", () => {
  it("lists every page the signed-in person asked to keep, with its outcome", async () => {
    const read = createClaimOutcomesHandler({
      authenticate: () =>
        Promise.resolve({
          uid: "person:sam",
          email: "sam@gmail.com",
          emailVerified: true,
          isAdmin: false,
        }),
      store: {
        listForSubject: (uid) =>
          Promise.resolve(
            uid === "person:sam"
              ? [
                  claim({
                    status: "rejected",
                    reviewedAt: "2026-11-18T15:00:00.000Z",
                    reviewedBy: "admin:1",
                    reviewReason: "internal note",
                  }),
                ]
              : [],
          ),
      },
      findOrganization: () => Promise.resolve(found),
    });
    const response = await read(
      new Request("https://bp.test/api/organizations/claims"),
    );
    const body = await response.json();
    expect(body).toEqual({
      claims: [
        {
          organizationName: "Lakeside Robotics",
          pageHref: "/organizations/lakeside-robotics",
          status: "rejected",
          at: "2026-11-18T15:00:00.000Z",
          atOnce: false,
        },
      ],
    });
    // A reviewer's own note stays with the operator.
    expect(JSON.stringify(body)).not.toContain("internal note");
  });

  it("asks anyone signed out to sign in", async () => {
    const read = createClaimOutcomesHandler({
      authenticate: () => Promise.resolve(null),
    });
    expect((await read(new Request("https://bp.test/x"))).status).toBe(401);
  });

  it("names a page by its address when the page can't be read", async () => {
    // No Organization store is reachable in a unit test, so the default read
    // fails, and the claim still lists under its address.
    const read = createClaimOutcomesHandler({
      authenticate: () =>
        Promise.resolve({
          uid: "person:sam",
          email: "sam@gmail.com",
          emailVerified: true,
          isAdmin: false,
        }),
      store: { listForSubject: () => Promise.resolve([claim({})]) },
    });
    const response = await read(
      new Request("https://bp.test/api/organizations/claims"),
    );
    expect(await response.json()).toMatchObject({
      claims: [{ organizationName: "lakeside-robotics", atOnce: false }],
    });
  });
});
