import type { Analytics } from "firebase/analytics";
import { getAnalytics, isSupported } from "firebase/analytics";
import type { FirebaseOptions } from "firebase/app";
import { initializeApp } from "firebase/app";
import type { Auth } from "firebase/auth";
import { getAuth, connectAuthEmulator } from "firebase/auth";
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

let auth: Auth | null = null;
let storage: FirebaseStorage | null = null;
let analytics: Analytics | null = null;

if (shouldInitializeFirebase) {
  const initializedApp = initializeApp(firebaseConfig);

  auth = getAuth(initializedApp);

  storage = getStorage(initializedApp);

  if (useEmulator) {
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
  storage = null;
  analytics = null;
}

export const isFirebaseConfigured = shouldInitializeFirebase;

export function requireFirebaseAuth(): Auth {
  if (!auth) {
    throw new Error("Firebase Auth has not been initialized");
  }
  return auth;
}

export { analytics, auth, storage };
