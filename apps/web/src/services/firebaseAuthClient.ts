import { getAuth, connectAuthEmulator, type Auth } from "firebase/auth";

import {
  firebaseApp,
  isFirebaseConfigured,
  useEmulator,
} from "./firebaseClientApp";
import { firebaseEmulatorConfig } from "./firebaseEnvironment";

export const auth: Auth | null = isFirebaseConfigured
  ? getAuth(firebaseApp())
  : null;
if (auth && useEmulator) {
  try {
    connectAuthEmulator(auth, firebaseEmulatorConfig(process.env).authUrl, {
      disableWarnings: true,
    });
  } catch (error) {
    if (
      !(
        error instanceof Error &&
        "code" in error &&
        error.code === "auth/emulator-config-failed"
      )
    ) {
      throw error;
    }
  }
}

export function requireFirebaseAuth(): Auth {
  if (!auth) {
    throw new Error("Firebase Auth has not been initialized");
  }
  return auth;
}
