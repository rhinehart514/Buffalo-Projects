import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { createFirestoreFixture } from "@/test/firestoreFixture";

/** Exercise route authentication and persistence against the in-memory Admin boundary. */
export function installAdminNetworkFixture(uid: string, email: string) {
  const fixture = createFirestoreFixture();
  fixture.seed(`builders/${uid}`, { status: "active", email });
  Object.defineProperty(adminAuth, "verifyIdToken", {
    configurable: true,
    value: async () => ({ uid, email, email_verified: true }),
  });
  Object.defineProperty(adminDb, "collection", {
    configurable: true,
    value: fixture.db.collection.bind(fixture.db),
  });
  Object.defineProperty(adminDb, "collectionGroup", {
    configurable: true,
    value: fixture.db.collectionGroup.bind(fixture.db),
  });
  Object.defineProperty(adminDb, "runTransaction", {
    configurable: true,
    value: fixture.db.runTransaction.bind(fixture.db),
  });
  return fixture;
}

export function restoreAdminNetworkFixture() {
  Reflect.deleteProperty(adminAuth, "verifyIdToken");
  Reflect.deleteProperty(adminDb, "collection");
  Reflect.deleteProperty(adminDb, "collectionGroup");
  Reflect.deleteProperty(adminDb, "runTransaction");
}
