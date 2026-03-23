import {
  cert,
  getApps,
  initializeApp,
  type ServiceAccount,
} from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

// Clear emulator env vars when not using emulators, so the Admin SDK
// connects to production Firestore instead of a non-running local emulator.
if (process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"] !== "1") {
  delete process.env["FIRESTORE_EMULATOR_HOST"];
  delete process.env["FIREBASE_AUTH_EMULATOR_URL"];
  delete process.env["FIREBASE_STORAGE_EMULATOR_HOST"];
}

function initAdmin() {
  if (getApps().length > 0) {
    return { auth: getAuth(), db: getFirestore() };
  }

  const base64 = process.env["FIREBASE_SERVICE_ACCOUNT_BASE64"];
  if (!base64) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_BASE64 env var is not set");
  }

  const serviceAccount = JSON.parse(
    Buffer.from(base64, "base64").toString("utf-8"),
  ) as ServiceAccount;

  initializeApp({ credential: cert(serviceAccount) });

  return { auth: getAuth(), db: getFirestore() };
}

const admin = initAdmin();

export const adminAuth = admin.auth;
export const adminDb = admin.db;
