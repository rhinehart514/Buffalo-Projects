// Firebase configuration and initialization
import { getAnalytics, isSupported } from "firebase/analytics";
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { connectStorageEmulator, getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

// Validate Firebase configuration
const validateFirebaseConfig = () => {
  const requiredVars = [
    "VITE_FIREBASE_API_KEY",
    "VITE_FIREBASE_AUTH_DOMAIN",
    "VITE_FIREBASE_PROJECT_ID",
    "VITE_FIREBASE_STORAGE_BUCKET",
    "VITE_FIREBASE_MESSAGING_SENDER_ID",
    "VITE_FIREBASE_APP_ID",
  ];

  const missing = requiredVars.filter((key) => !import.meta.env[key]);

  // In development, warn but don't crash if config is missing
  if (missing.length > 0) {
    if (import.meta.env.DEV) {
      console.warn(
        `⚠️ Missing Firebase environment variables: ${missing.join(", ")}`
      );
      console.warn(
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
  if (
    !import.meta.env.DEV &&
    import.meta.env.VITE_FIREBASE_API_KEY &&
    !import.meta.env.VITE_FIREBASE_API_KEY.startsWith("AIza")
  ) {
    throw new Error("Invalid Firebase API key format");
  }

  // Only warn about project ID format in production
  if (
    !import.meta.env.DEV &&
    import.meta.env.VITE_FIREBASE_PROJECT_ID &&
    !import.meta.env.VITE_FIREBASE_PROJECT_ID.includes("buffalo-projects")
  ) {
    console.warn(
      "Firebase project ID does not match expected Buffalo Projects format"
    );
  }

  return true; // Firebase can be initialized
};

// Check if Firebase should be initialized
const shouldInitializeFirebase = validateFirebaseConfig();

// Initialize Firebase conditionally
let app: any = null;
let auth: any = null;
let db: any = null;
let storage: any = null;
let analytics: any = null;

if (shouldInitializeFirebase) {
  // Initialize Firebase only if we have valid configuration
  app = initializeApp(firebaseConfig);

  // Initialize Firebase services
  auth = getAuth(app);
  db = getFirestore(app);
  storage = getStorage(app);

  // Initialize Analytics only if supported (browser environment)
  if (typeof window !== "undefined") {
    isSupported().then((supported) => {
      if (supported) {
        analytics = getAnalytics(app);
      }
    });
  }
} else {
  // Create mock services for development without Firebase
  console.warn("🔧 Running without Firebase. Using local storage only.");

  // Export null services that components can check
  auth = null;
  db = null;
  storage = null;
  analytics = null;
}

export { analytics, auth, db, storage };

// Development emulator setup (commented out for production)
// Note: Emulator setup disabled for production Firebase integration
if (
  import.meta.env.DEV &&
  typeof window !== "undefined" &&
  shouldInitializeFirebase
) {
  // Only connect to emulators in development and if Firebase is initialized
  try {
    connectAuthEmulator(auth, "http://localhost:9099");
    connectFirestoreEmulator(db, "localhost", 8080);
    connectStorageEmulator(storage, "localhost", 9199);
  } catch (error) {
    // Emulators might already be connected, ignore connection errors
    console.error("Firebase emulators connection info:", error);
  }
}

export default app;
