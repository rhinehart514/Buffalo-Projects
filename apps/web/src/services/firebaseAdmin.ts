import {
  cert,
  getApps,
  initializeApp,
  type ServiceAccount,
} from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

const isFirebaseEmulatorEnabled =
  process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"] === "1" ||
  process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"]?.toLowerCase() === "true";

function authEmulatorHostFromUrl(url: string): string {
  try {
    return new URL(url).host;
  } catch {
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
  process.env["FIRESTORE_EMULATOR_HOST"] ??= "localhost:8180";
  process.env["FIREBASE_AUTH_EMULATOR_URL"] ??= "http://localhost:9099";
  process.env["FIREBASE_AUTH_EMULATOR_HOST"] ??= authEmulatorHostFromUrl(
    process.env["FIREBASE_AUTH_EMULATOR_URL"],
  );
  process.env["FIREBASE_STORAGE_EMULATOR_HOST"] ??= "localhost:9199";
}

/** Whether the Admin SDK has credentials (or an emulator) to connect with. */
export function isFirebaseAdminConfigured(): boolean {
  return (
    isFirebaseEmulatorEnabled ||
    Boolean(process.env["FIREBASE_SERVICE_ACCOUNT_BASE64"])
  );
}

type AdminServices = {
  auth: Auth;
  db: Firestore;
};

// Get the Firestore instance with `ignoreUndefinedProperties` so optional
// fields left `undefined` (e.g. an unlinked work entry's projectId) are dropped
// rather than throwing "Cannot use undefined as a Firestore value". settings()
// may only be applied once, before first use — on re-init (HMR / repeated
// import) the instance is already configured, so swallow that error.
function firestoreWithSettings(): Firestore {
  const db = getFirestore();
  try {
    db.settings({ ignoreUndefinedProperties: true });
  } catch {
    // Already configured / already used — safe to ignore.
  }
  return db;
}

function initAdmin(): AdminServices {
  if (getApps().length > 0) {
    return { auth: getAuth(), db: firestoreWithSettings() };
  }

  const storageBucket =
    process.env["NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET"]?.trim() || undefined;

  if (isFirebaseEmulatorEnabled) {
    initializeApp({
      projectId:
        process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"] ?? "demo-buffalo",
      storageBucket,
    });
    return { auth: getAuth(), db: firestoreWithSettings() };
  }

  const base64 = process.env["FIREBASE_SERVICE_ACCOUNT_BASE64"];
  if (!base64) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_BASE64 env var is not set");
  }

  const serviceAccount = JSON.parse(
    Buffer.from(base64, "base64").toString("utf-8"),
  ) as ServiceAccount;

  initializeApp({ credential: cert(serviceAccount), storageBucket });

  return { auth: getAuth(), db: firestoreWithSettings() };
}

let admin: AdminServices | undefined;

function getAdmin(): AdminServices {
  return (admin ??= initAdmin());
}

/**
 * Keep route modules importable before server credentials are available. The
 * first method call still resolves the real Admin service and therefore keeps
 * missing credentials fail-fast at the operation boundary.
 */
function createLazyService<T extends object>(resolve: () => T): T {
  const target = Object.create(null) as T;

  return new Proxy(target, {
    get(currentTarget, property) {
      if (property in currentTarget) {
        return currentTarget[property as keyof T];
      }

      const service = resolve();
      const member = service[property as keyof T];
      if (typeof member !== "function") {
        return member;
      }

      return member.bind(service) as T[keyof T];
    },
  });
}

export const adminAuth = createLazyService<Auth>(() => getAdmin().auth);
export const adminDb = createLazyService<Firestore>(() => getAdmin().db);
