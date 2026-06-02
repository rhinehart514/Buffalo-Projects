import {
  cert,
  getApps,
  initializeApp,
  type ServiceAccount,
} from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

const isFirebaseEmulatorEnabled =
  process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"] === "1" ||
  process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"]?.toLowerCase() === "true";

function authEmulatorHostFromUrl(url: string): string {
  try {
    return new URL(url).host;
  } catch (_err) {
    return url.replace(/^https?:\/\//, "");
  }
}

// Clear emulator env vars when not using emulators, so the Admin SDK
// connects to production Firestore instead of a non-running local emulator.
if (!isFirebaseEmulatorEnabled) {
  delete process.env["FIRESTORE_EMULATOR_HOST"];
  delete process.env["FIREBASE_AUTH_EMULATOR_HOST"];
  delete process.env["FIREBASE_AUTH_EMULATOR_URL"];
  delete process.env["FIREBASE_STORAGE_EMULATOR_HOST"];
} else {
  process.env["FIRESTORE_EMULATOR_HOST"] ??= "localhost:8080";
  process.env["FIREBASE_AUTH_EMULATOR_URL"] ??= "http://localhost:9099";
  process.env["FIREBASE_AUTH_EMULATOR_HOST"] ??= authEmulatorHostFromUrl(
    process.env["FIREBASE_AUTH_EMULATOR_URL"],
  );
  process.env["FIREBASE_STORAGE_EMULATOR_HOST"] ??= "localhost:9199";
}

// Get the Firestore instance with `ignoreUndefinedProperties` so optional
// fields left `undefined` (e.g. an unlinked work entry's projectId) are dropped
// rather than throwing "Cannot use undefined as a Firestore value". settings()
// may only be applied once, before first use — on re-init (HMR / repeated
// import) the instance is already configured, so swallow that error.
function firestoreWithSettings() {
  const db = getFirestore();
  try {
    db.settings({ ignoreUndefinedProperties: true });
  } catch {
    // Already configured / already used — safe to ignore.
  }
  return db;
}

function initAdmin() {
  if (getApps().length > 0) {
    return { auth: getAuth(), db: firestoreWithSettings() };
  }

  if (isFirebaseEmulatorEnabled) {
    initializeApp({
      projectId:
        process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"] ?? "demo-buffalo",
    });
    return { auth: getAuth(), db: firestoreWithSettings() };
  }

  const base64 = process.env["FIREBASE_SERVICE_ACCOUNT_BASE64"];
  if (!base64) {
    if (
      process.env["VITEST"] === "true" ||
      process.env["NODE_ENV"] === "test" ||
      process.env["NEXT_PHASE"] === "phase-production-build"
    ) {
      initializeApp({
        projectId:
          process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"] ?? "demo-buffalo",
      });
      return { auth: getAuth(), db: firestoreWithSettings() };
    }

    throw new Error("FIREBASE_SERVICE_ACCOUNT_BASE64 env var is not set");
  }

  const serviceAccount = JSON.parse(
    Buffer.from(base64, "base64").toString("utf-8"),
  ) as ServiceAccount;

  initializeApp({ credential: cert(serviceAccount) });

  return { auth: getAuth(), db: firestoreWithSettings() };
}

const admin = initAdmin();

export const adminAuth = admin.auth;
export const adminDb = admin.db;
