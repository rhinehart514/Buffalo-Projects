import type { Analytics } from "firebase/analytics";
import { getAnalytics, isSupported } from "firebase/analytics";
import type { FirebaseApp, FirebaseOptions } from "firebase/app";
import { initializeApp } from "firebase/app";
import type { Auth } from "firebase/auth";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import {
  initializeFirestore,
  getFirestore,
  connectFirestoreEmulator,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";
import type { FirebaseStorage } from "firebase/storage";
import { getStorage, connectStorageEmulator } from "firebase/storage";

import {
  getEnvVar,
  getFirebaseConfig,
  isFirebaseEmulatorEnabled,
} from "../utils/env";
import { logger } from "../utils/logger";

import { getStoredAnalyticsConsent } from "./analyticsConsent";

const firebaseConfig: FirebaseOptions = getFirebaseConfig();
const hasMeasurementId = Boolean(firebaseConfig.measurementId?.trim());
const analyticsExplicitlyEnabled = ["1", "true"].includes(
  (getEnvVar("NEXT_PUBLIC_ENABLE_ANALYTICS") ?? "").trim().toLowerCase(),
);
const hasUsableAnalyticsApiKey = /^AIza[0-9A-Za-z_-]{35}$/.test(
  firebaseConfig.apiKey ?? "",
);

// Opt-in flag to force emulator usage in dev/test
const useEmulator = isFirebaseEmulatorEnabled();

const validateFirebaseConfig = () => {
  const requiredFields = [
    "apiKey",
    "authDomain",
    "projectId",
    "storageBucket",
    "messagingSenderId",
    "appId",
  ] as const;

  const missing = requiredFields.filter((key) => !firebaseConfig[key]);

  const isBuildPhase =
    process.env["NEXT_PHASE"] === "phase-production-build" ||
    (process.env["VERCEL"] === "1" && typeof window === "undefined");

  if (!useEmulator && missing.length > 0) {
    const isDev = process.env.NODE_ENV === "development";
    if (isDev || isBuildPhase) {
      logger.warn(`Missing Firebase configuration: ${missing.join(", ")}`);
      logger.warn(
        "Firebase features will be disabled. Add environment variables or set NEXT_PUBLIC_FIREBASE_EMULATOR=1 to use local emulators.",
      );
      return false;
    } else {
      throw new Error(
        `Missing required Firebase configuration: ${missing.join(", ")}`,
      );
    }
  }

  const apiKey = firebaseConfig.apiKey;
  const isProd = process.env.NODE_ENV === "production";
  const isBuild = process.env["NEXT_PHASE"] === "phase-production-build";

  const hasPlaceholderValues =
    typeof apiKey === "string" &&
    (apiKey.includes("your_") || apiKey.includes("_here") || apiKey === "");

  if (!useEmulator && hasPlaceholderValues) {
    if (isProd && !isBuild) {
      throw new Error(
        "Invalid Firebase API key format - placeholder values detected",
      );
    }
    logger.warn(
      "Placeholder Firebase API key detected. Firebase features disabled.",
    );
    return false;
  }

  if (
    !useEmulator &&
    isProd &&
    !isBuild &&
    typeof apiKey === "string" &&
    !apiKey.startsWith("AIza")
  ) {
    throw new Error("Invalid Firebase API key format");
  }

  const projectId = firebaseConfig.projectId;
  if (
    isProd &&
    typeof projectId === "string" &&
    !projectId.includes("buffalo-projects")
  ) {
    logger.warn(
      "Firebase project ID does not match expected Buffalo Projects format",
    );
  }

  return true;
};

const shouldInitializeFirebase = validateFirebaseConfig() || useEmulator;

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;
let analytics: Analytics | null = null;

if (shouldInitializeFirebase) {
  const initializedApp = initializeApp(firebaseConfig);
  app = initializedApp;

  auth = getAuth(initializedApp);

  // Use modern persistent local cache API (browser-only)
  // Falls back to getFirestore for Node.js/SSR environments
  if (typeof window !== "undefined" && !useEmulator) {
    try {
      db = initializeFirestore(initializedApp, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch (error) {
      logger.warn(
        "Failed to initialize persistent cache, using standard Firestore:",
        error,
      );
      db = getFirestore(initializedApp);
    }
  } else {
    db = getFirestore(initializedApp);
  }

  storage = getStorage(initializedApp);

  if (useEmulator) {
    const firestoreEmulatorHost =
      getEnvVar("NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST") ?? "localhost:8180";
    const [firestoreHost = "localhost", firestorePort = "8180"] =
      firestoreEmulatorHost.split(":");
    try {
      connectAuthEmulator(
        auth,
        process.env["FIREBASE_AUTH_EMULATOR_URL"] || "http://localhost:9099",
        { disableWarnings: true },
      );
    } catch {
      // no-op
    }
    try {
      connectFirestoreEmulator(db, firestoreHost, Number(firestorePort));
    } catch {
      // no-op
    }
    try {
      connectStorageEmulator(
        storage,
        process.env["FIREBASE_STORAGE_EMULATOR_HOST"]?.split(":")[0] ||
          "localhost",
        Number(process.env["FIREBASE_STORAGE_EMULATOR_HOST"]?.split(":")[1]) ||
          9199,
      );
    } catch {
      // no-op
    }
  }

  const browserHasNetwork =
    typeof navigator === "undefined" || navigator.onLine !== false;
  const canInitializeAnalytics =
    typeof window !== "undefined" &&
    !useEmulator &&
    analyticsExplicitlyEnabled &&
    getStoredAnalyticsConsent() === "granted" &&
    hasUsableAnalyticsApiKey &&
    hasMeasurementId &&
    browserHasNetwork;

  if (canInitializeAnalytics) {
    void isSupported()
      .then((supported) => {
        if (supported) {
          analytics = getAnalytics(initializedApp);
        }
      })
      .catch(() => {
        logger.warn("Firebase Analytics is not supported in this environment");
      });
  }
} else {
  logger.warn("Running without Firebase. Using local storage only.");

  auth = null;
  db = null;
  storage = null;
  analytics = null;
}

export const isFirebaseConfigured = shouldInitializeFirebase;

export function requireFirebaseApp(): FirebaseApp {
  if (!app) {
    throw new Error("Firebase app has not been initialized");
  }
  return app;
}

export function requireFirebaseAuth(): Auth {
  if (!auth) {
    throw new Error("Firebase Auth has not been initialized");
  }
  return auth;
}

export function requireFirestore(): Firestore {
  if (!db) {
    throw new Error("Firebase Firestore has not been initialized");
  }
  return db;
}

export function requireFirebaseStorage(): FirebaseStorage {
  if (!storage) {
    throw new Error("Firebase Storage has not been initialized");
  }
  return storage;
}

export { analytics, auth, db, storage };

export default app;
