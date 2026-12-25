import type { DecodedIdToken } from "firebase-admin/auth";

import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const DB_METHODS = [
  "collection",
  "collectionGroup",
  "runTransaction",
  "getAll",
  "batch",
] as const;

type AdminDbStandIn = Partial<
  Record<(typeof DB_METHODS)[number], CallableFunction>
>;

/** Point the Admin database at a stand-in for as long as the test needs it. */
export function installAdminDb(db: AdminDbStandIn) {
  for (const method of DB_METHODS) {
    Object.defineProperty(adminDb, method, {
      configurable: true,
      value: db[method]?.bind(db),
    });
  }
}

/** Exercise route authentication and persistence against the in-memory Admin boundary. */
export function installAdminNetworkFixture(uid: string, email: string) {
  const fixture = createFirestoreFixture();
  fixture.seed(`builders/${uid}`, { status: "active", email });
  signInAs(uid, email);
  installAdminDb(fixture.db);
  return fixture;
}

export function restoreAdminNetworkFixture() {
  Reflect.deleteProperty(adminAuth, "verifyIdToken");
  for (const method of DB_METHODS) {
    Reflect.deleteProperty(adminDb, method);
  }
}

/** Sign the next requests in as someone else, for routes two people use. */
export function signInAs(uid: string, email: string) {
  installToken({ uid, email, email_verified: true });
}

/** Sign the next requests in as an admin; a request with no token stays nobody's. */
export function signInAsAdmin(uid = "admin-1", email = "admin@test.com") {
  installToken({ uid, email, email_verified: true, admin: true });
}

function installToken(token: Partial<DecodedIdToken>) {
  Object.defineProperty(adminAuth, "verifyIdToken", {
    configurable: true,
    value: async () => token,
  });
}
