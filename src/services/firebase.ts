// Firebase configuration and initialization
import type { Analytics } from "firebase/analytics";
import { getAnalytics, isSupported } from "firebase/analytics";
import type { FirebaseApp, FirebaseOptions } from "firebase/app";
import { initializeApp } from "firebase/app";
import type { Auth } from "firebase/auth";
import { getAuth } from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import { getFirestore } from "firebase/firestore";
import type { FirebaseStorage } from "firebase/storage";
import { getStorage } from "firebase/storage";

import { logger } from "../utils/logger";

const rawEnv = {
  VITE_FIREBASE_API_KEY:
    typeof import.meta.env['VITE_FIREBASE_API_KEY'] === "string"
      ? import.meta.env['VITE_FIREBASE_API_KEY']
      : undefined,
  VITE_FIREBASE_AUTH_DOMAIN:
    typeof import.meta.env['VITE_FIREBASE_AUTH_DOMAIN'] === "string"
      ? import.meta.env['VITE_FIREBASE_AUTH_DOMAIN']
      : undefined,
  VITE_FIREBASE_PROJECT_ID:
    typeof import.meta.env['VITE_FIREBASE_PROJECT_ID'] === "string"
      ? import.meta.env['VITE_FIREBASE_PROJECT_ID']
      : undefined,
  VITE_FIREBASE_STORAGE_BUCKET:
    typeof import.meta.env['VITE_FIREBASE_STORAGE_BUCKET'] === "string"
      ? import.meta.env['VITE_FIREBASE_STORAGE_BUCKET']
      : undefined,
  VITE_FIREBASE_MESSAGING_SENDER_ID:
    typeof import.meta.env['VITE_FIREBASE_MESSAGING_SENDER_ID'] === "string"
      ? import.meta.env['VITE_FIREBASE_MESSAGING_SENDER_ID']
      : undefined,
  VITE_FIREBASE_APP_ID:
    typeof import.meta.env['VITE_FIREBASE_APP_ID'] === "string"
      ? import.meta.env['VITE_FIREBASE_APP_ID']
      : undefined,
  VITE_FIREBASE_MEASUREMENT_ID:
    typeof import.meta.env['VITE_FIREBASE_MEASUREMENT_ID'] === "string"
      ? import.meta.env['VITE_FIREBASE_MEASUREMENT_ID']
      : undefined,
} as const;

const firebaseConfig: FirebaseOptions = {
  apiKey: String(rawEnv.VITE_FIREBASE_API_KEY ?? ""),
  authDomain: String(rawEnv.VITE_FIREBASE_AUTH_DOMAIN ?? ""),
  projectId: String(rawEnv.VITE_FIREBASE_PROJECT_ID ?? ""),
  storageBucket: String(rawEnv.VITE_FIREBASE_STORAGE_BUCKET ?? ""),
  messagingSenderId: String(rawEnv.VITE_FIREBASE_MESSAGING_SENDER_ID ?? ""),
  appId: String(rawEnv.VITE_FIREBASE_APP_ID ?? ""),
};

if (typeof rawEnv.VITE_FIREBASE_MEASUREMENT_ID === "string" && rawEnv.VITE_FIREBASE_MEASUREMENT_ID.length > 0) {
  (firebaseConfig as unknown as { measurementId: string }).measurementId = rawEnv.VITE_FIREBASE_MEASUREMENT_ID;
}

// Validate Firebase configuration
const validateFirebaseConfig = () => {
  const requiredVars = [
    "VITE_FIREBASE_API_KEY",
    "VITE_FIREBASE_AUTH_DOMAIN",
    "VITE_FIREBASE_PROJECT_ID",
    "VITE_FIREBASE_STORAGE_BUCKET",
    "VITE_FIREBASE_MESSAGING_SENDER_ID",
    "VITE_FIREBASE_APP_ID",
  ] as const;

  const missing = requiredVars.filter((key) => !rawEnv[key]);

  // In development, warn but don't crash if config is missing
  if (missing.length > 0) {
    if (import.meta.env.DEV) {
      logger.warn(
        `⚠️ Missing Firebase environment variables: ${missing.join(", ")}`
      );
      logger.warn(
        "Using placeholder values for development. Firebase features will be disabled."
      );
      return false; // Signal that Firebase should not be initialized
    } else {
      throw new Error(
        `Missing required Firebase environment variables: ${missing.join(", ")}`
      );
    }
  }

  // Validate API key format only in production
  const apiKey = rawEnv.VITE_FIREBASE_API_KEY;
  if (!import.meta.env.DEV && typeof apiKey === "string" && !apiKey.startsWith("AIza")) {
    throw new Error("Invalid Firebase API key format");
  }

  // Only warn about project ID format in production
  const projectId = rawEnv.VITE_FIREBASE_PROJECT_ID;
  if (!import.meta.env.DEV && typeof projectId === "string" && !projectId.includes("buffalo-projects")) {
    logger.warn(
      "Firebase project ID does not match expected Buffalo Projects format"
    );
  }

  return true; // Firebase can be initialized
};

// Check if Firebase should be initialized
const shouldInitializeFirebase = validateFirebaseConfig();

// Initialize Firebase conditionally
let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;
let analytics: Analytics | null = null;

if (shouldInitializeFirebase) {
  // Initialize Firebase only if we have valid configuration
  const initializedApp = initializeApp(firebaseConfig);
  app = initializedApp;

  // Initialize Firebase services
  auth = getAuth(initializedApp);
  db = getFirestore(initializedApp);
  storage = getStorage(initializedApp);

  // Initialize Analytics only if supported (browser environment)
  if (typeof window !== "undefined") {
    void isSupported().then((supported) => {
      if (supported) {
        analytics = getAnalytics(initializedApp);
      }
    });
  }
} else {
  // Create mock services for development without Firebase
  logger.warn("🔧 Running without Firebase. Using local storage only.");

  // Export null services that components can check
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

// Development emulator setup (commented out for production)
// Note: Uncomment below to use Firebase emulators in development
// if (
//   import.meta.env.DEV &&
//   typeof window !== "undefined" &&
//   shouldInitializeFirebase
// ) {
//   // Only connect to emulators in development and if Firebase is initialized
//   try {
//     connectAuthEmulator(auth, "http://localhost:9099");
//     connectFirestoreEmulator(db, "localhost", 8080);
//     connectStorageEmulator(storage, "localhost", 9199);
//   } catch (error) {
//     // Emulators might already be connected, ignore connection errors
//     console.error("Firebase emulators connection info:", error);
//   }
// }

export default app;
