import { getApps, initializeApp } from "firebase/app";

import { getFirebaseConfig, isFirebaseEmulatorEnabled } from "./firebaseConfig";
import { firebaseConfigSchema } from "./firebaseEnvironment";

import { logger } from "@/utils/logger";

export const firebaseConfig = getFirebaseConfig();

// Opt-in flag to force emulator usage in dev/test
export const useEmulator = isFirebaseEmulatorEnabled();

const validateFirebaseConfig = () => {
  const validation = firebaseConfigSchema.safeParse(firebaseConfig);
  const missing = validation.success
    ? []
    : validation.error.issues.map((issue) => String(issue.path[0]));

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
    apiKey.includes("your_") || apiKey.includes("_here") || apiKey === "";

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

  if (!useEmulator && isProd && !isBuild && !apiKey.startsWith("AIza")) {
    throw new Error("Invalid Firebase API key format");
  }

  const projectId = firebaseConfig.projectId;
  if (isProd && !projectId.includes("buffalo-projects")) {
    logger.warn(
      "Firebase project ID does not match expected Buffalo Projects format",
    );
  }

  return true;
};

export const isFirebaseConfigured = validateFirebaseConfig() || useEmulator;

export function firebaseApp() {
  return (
    getApps().find((app) => app.name === "[DEFAULT]") ??
    initializeApp(firebaseConfig)
  );
}

if (!isFirebaseConfigured) {
  logger.warn("Running without Firebase. Using local storage only.");
}
