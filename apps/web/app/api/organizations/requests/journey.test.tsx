import { randomUUID } from "node:crypto";
import { act, render, screen } from "@testing-library/react";
import { deleteApp, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import OrganizationPage from "../../../(public)/organizations/[slug]/page";
import { POST as REVIEW } from "../../admin/organization-claims/[requestId]/route";
import { POST as ACTIVATE } from "../../manage/organizations/[id]/activate/route";
import { POST as PREVIEW } from "../../manage/organizations/[id]/preview/route";
import { POST as PUBLISH } from "../../manage/organizations/[id]/publish/route";
import { GET as PUBLIC_READ } from "../[idOrSlug]/route";
import { createOrganizationRequestHandler } from "./handler";
import { findPublicOrganization } from "@/organizations/capabilities";
import { createOrganizationClaimRequestStore } from "@/organizations/claimRequests";
import { createOrganizationRepository } from "@/organizations/repository";
import { adminAuth } from "@/services/firebaseAdmin";
import {
  bindOrganizationRouteDatabase,
  organizationRouteFixture,
} from "@/test/organizationRouteFixture";

async function journey(
  db: Firestore,
  ownerToken: string,
  adminToken: string,
  cleanup = false,
) {
  const name = `Orgfix Journey ${randomUUID()}`;
  const request = (
    body:
      | {
          name: string;
          website: string;
          reason: string;
        }
      | {
          decision: "approve";
          reason: string;
        }
      | {
          schemaVersion: number;
          expectedRevision: number;
          reason: string;
          authoredDescription: string;
        },
    token = ownerToken,
  ) =>
    new Request("http://localhost/api/organizations", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  const store = createOrganizationClaimRequestStore(db);
  const repository = createOrganizationRepository(db);
  // Keep the rate limiter out of this storage/auth journey; actual add and review handlers remain in use.
  const add = createOrganizationRequestHandler({
    store,
    repository,
    listPublic: async () => [],
    rateLimit: async () => ({ allowed: true }),
  });
  let organizationId: string | null = null;
  let slug: string | null = null;
  let requestId: string | null = null;
  try {
    const added = await add(
      request({
        name,
        website: "https://example.org",
        reason: "I direct and maintain this organization.",
      }),
    );
    expect(added.status).toBe(201);
    requestId = (await added.json()).requestId;
    const claim = await store.get(requestId!);
    expect(claim?.status).toBe("pending");
    organizationId = claim!.organizationId;
    slug = claim!.organizationSlug;
    expect((await repository.get(organizationId))?.lifecycle).toBe("inactive");
    expect(await repository.listGrants(organizationId)).toEqual([]);
    expect(
      (await findPublicOrganization({ idOrSlug: slug }, repository)).found,
    ).toBe(false);
    const approved = await REVIEW(
      request(
        {
          decision: "approve",
          reason: "Official organization authority verified.",
        },
        adminToken,
      ),
      {
        params: Promise.resolve({ requestId: requestId! }),
      },
    );
    expect(approved.status).toBe(200);
    expect(await approved.json()).toMatchObject({
      grant: { role: "owner", status: "active" },
      changed: true,
    });
    expect((await repository.get(organizationId))?.revision).toBe(2);
    const context = { params: Promise.resolve({ id: organizationId }) };
    const draft = {
      schemaVersion: 1,
      expectedRevision: 2,
      reason: "Review organization page",
      authoredDescription: "Local workshops for Buffalo makers.",
    };
    const preview = await PREVIEW(request(draft), context);
    expect(preview.status).toBe(200);
    expect(await preview.json()).toMatchObject({
      publicImpact: "none",
      projection: { organization: { lifecycle: "active", revision: 3 } },
    });
    expect((await repository.get(organizationId))?.lifecycle).toBe("inactive");
    const activation = await ACTIVATE(request(draft), context);
    expect(activation.status).toBe(200);
    expect((await repository.get(organizationId))?.lifecycle).toBe("active");
    const published = await PUBLISH(
      request({
        ...draft,
        expectedRevision: 3,
        authoredDescription: "Published workshops for Buffalo makers.",
      }),
      context,
    );
    expect(published.status).toBe(200);
    expect(await published.json()).toMatchObject({
      revision: 4,
      projection: {
        organization: {
          authoredDescription: "Published workshops for Buffalo makers.",
        },
      },
    });
    const publicResult = await findPublicOrganization(
      { idOrSlug: slug },
      repository,
    );
    expect(publicResult.found).toBe(true);
    for (const idOrSlug of [organizationId, slug]) {
      const response = await PUBLIC_READ(
        new Request("http://localhost/api/organizations"),
        { params: Promise.resolve({ idOrSlug }) },
      );
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({
        organization: { id: organizationId, revision: 4 },
      });
    }
    await act(async () => {
      render(
        await OrganizationPage({ params: Promise.resolve({ slug: slug! }) }),
      );
    });
    expect(screen.getByRole("heading", { name })).toBeVisible();
    expect(
      screen.getByText("Published workshops for Buffalo makers."),
    ).toBeVisible();
  } finally {
    // Scope emulator cleanup to the records this journey created; never clear shared fixtures.
    if (cleanup) {
      if (organizationId) {
        await db.recursiveDelete(
          db.collection("organizationsV2").doc(organizationId),
        );
      }
      if (slug) {
        await db.collection("organizationSlugClaims").doc(slug).delete();
      }
      if (requestId) {
        await db
          .collection("organizationClaimRequestsV1")
          .doc(requestId)
          .delete();
      }
    }
  }
}

describe("add → approve → preview → activate → publish → public page", () => {
  it("completes the journey using real handlers and the in-memory Firestore fixture", async () => {
    const fixture = organizationRouteFixture();
    fixture.verify.mockImplementation(async (token: string) => ({
      uid: token === "admin-token" ? "admin-reviewer" : "requester",
      email: "requester@example.org",
      email_verified: true,
      admin: token === "admin-token",
    }));
    try {
      await journey(fixture.db, "owner-token", "admin-token");
    } finally {
      fixture.restore();
    }
  });
  it.runIf(process.env["ORGANIZATION_EMULATOR_JOURNEY"] === "1")(
    "completes the journey with Firestore and Auth emulators",
    async () => {
      // Refuse any nonlocal host or a production project even when the opt-in flag is set.
      expect(process.env["FIRESTORE_EMULATOR_HOST"]).toMatch(
        /^(localhost|127\.0\.0\.1):8180$/,
      );
      expect(process.env["FIREBASE_AUTH_EMULATOR_HOST"]).toMatch(
        /^(localhost|127\.0\.0\.1):9099$/,
      );
      const app = initializeApp(
        { projectId: "demo-buffalo" },
        `organization-journey-${randomUUID()}`,
      );
      const db = getFirestore(app);
      db.settings({ ignoreUndefinedProperties: true });
      const auth = getAuth(app);
      const restoreDatabase = bindOrganizationRouteDatabase(db);
      const descriptor = Object.getOwnPropertyDescriptor(
        adminAuth,
        "verifyIdToken",
      );
      Object.defineProperty(adminAuth, "verifyIdToken", {
        configurable: true,
        value: auth.verifyIdToken.bind(auth),
      });
      const userIds: string[] = [];
      try {
        async function account(admin: boolean) {
          const email = `orgfix-${randomUUID()}@example.test`;
          const password = "OrganizationJourney1";
          const user = await auth.createUser({
            email,
            password,
            emailVerified: true,
          });
          userIds.push(user.uid);
          if (admin) {
            await auth.setCustomUserClaims(user.uid, { admin: true });
          }
          const response = await fetch(
            `http://${process.env["FIREBASE_AUTH_EMULATOR_HOST"]}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-emulator-key`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                email,
                password,
                returnSecureToken: true,
              }),
            },
          );
          expect(response.status).toBe(200);
          return (await response.json()).idToken as string;
        }
        await journey(db, await account(false), await account(true), true);
      } finally {
        for (const uid of userIds) {
          await auth.deleteUser(uid);
        }
        restoreDatabase();
        if (descriptor) {
          Object.defineProperty(adminAuth, "verifyIdToken", descriptor);
        } else {
          Reflect.deleteProperty(adminAuth, "verifyIdToken");
        }
        await deleteApp(app);
      }
    },
  );
});
