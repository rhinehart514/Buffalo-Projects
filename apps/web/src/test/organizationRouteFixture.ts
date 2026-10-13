import type { Firestore } from "firebase-admin/firestore";
import { vi } from "vitest";

import {
  organizationGrantFixture,
  organizationRecordFixture,
  ORGANIZATION_ACTOR,
} from "@/organizations/testFixtures";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { createFirestoreFixture } from "@/test/firestoreFixture";

/** Bind route defaults to the supplied test database; preserve lazy service descriptors. */
export function bindOrganizationRouteDatabase(db: Firestore) {
  const bindings = [
    ["collection", db.collection.bind(db)],
    ["runTransaction", db.runTransaction.bind(db)],
  ] as const;
  const descriptors = bindings.map(
    ([key]) => [key, Object.getOwnPropertyDescriptor(adminDb, key)] as const,
  );
  for (const [key, value] of bindings) {
    Object.defineProperty(adminDb, key, { configurable: true, value });
  }
  return () => {
    for (const [key, descriptor] of descriptors) {
      if (descriptor) {
        Object.defineProperty(adminDb, key, descriptor);
      } else {
        Reflect.deleteProperty(adminDb, key);
      }
    }
  };
}

export function organizationRouteFixture() {
  const fixture = createFirestoreFixture();
  fixture.seed(
    "organizationsV2/organization:one",
    organizationRecordFixture({ lifecycle: "inactive", revision: 2 }),
  );
  fixture.seed(
    "organizationsV2/organization:one/grants/grant:operator",
    organizationGrantFixture(),
  );
  const restoreDatabase = bindOrganizationRouteDatabase(fixture.db);
  const authDescriptor = Object.getOwnPropertyDescriptor(
    adminAuth,
    "verifyIdToken",
  );
  const verify = vi.fn().mockResolvedValue({
    uid: ORGANIZATION_ACTOR,
    email: "owner@example.org",
    email_verified: true,
  });
  Object.defineProperty(adminAuth, "verifyIdToken", {
    configurable: true,
    value: verify,
  });
  return {
    ...fixture,
    verify,
    restore: () => {
      restoreDatabase();
      if (authDescriptor) {
        Object.defineProperty(adminAuth, "verifyIdToken", authDescriptor);
      } else {
        Reflect.deleteProperty(adminAuth, "verifyIdToken");
      }
    },
  };
}

export const organizationRouteContext = () => ({
  params: Promise.resolve({ id: "organization:one" }),
});
export const organizationRouteCommand = (expectedRevision = 2) => ({
  schemaVersion: 1,
  expectedRevision,
  reason: "Publish reviewed organization information",
  authoredDescription: "Workshops and equipment for Buffalo makers.",
});
export function organizationRouteRequest(
  body: {
    schemaVersion?: number;
    expectedRevision?: number;
    reason?: string;
    authoredDescription?: string;
    lifecycle?: string;
    stewardship?: string;
  } = organizationRouteCommand(),
  authenticated = true,
) {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (authenticated) {
    headers.set("Authorization", "Bearer token");
  }
  return new Request(
    "https://example.org/api/manage/organizations/organization:one",
    {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    },
  );
}
