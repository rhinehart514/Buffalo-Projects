import {
  firebaseClientEnvironmentKeys as keys,
  isFirebaseEmulatorFlagEnabled,
  resolveFirebaseClientConfig,
} from "./firebaseEnvironment";

export function isFirebaseEmulatorEnabled(): boolean {
  return isFirebaseEmulatorFlagEnabled(
    process.env.NEXT_PUBLIC_FIREBASE_EMULATOR,
  );
}

export function getFirebaseConfig() {
  // Next puts a value in the browser bundle only where its name is written out.
  const env = {
    NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN:
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID:
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET:
      process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID:
      process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  } satisfies Record<(typeof keys)[keyof typeof keys], string | undefined>;
  const config = {
    apiKey: env[keys.apiKey] || "",
    authDomain: env[keys.authDomain] || "",
    projectId: env[keys.projectId] || "",
    storageBucket: env[keys.storageBucket] || "",
    messagingSenderId: env[keys.messagingSenderId] || "",
    appId: env[keys.appId] || "",
    measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || "",
  };

  return resolveFirebaseClientConfig(config, isFirebaseEmulatorEnabled());
}
