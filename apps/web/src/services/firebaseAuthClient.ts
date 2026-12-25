import {
  connectAuthEmulator,
  getAuth,
  onAuthStateChanged,
  type Auth,
} from "firebase/auth";

import {
  firebaseApp,
  isFirebaseConfigured,
  useEmulator,
} from "./firebaseClientApp";
import { firebaseEmulatorConfig } from "./firebaseEnvironment";
import { pagePerson } from "./http/pagePerson";

export const auth: Auth | null = isFirebaseConfigured
  ? getAuth(firebaseApp())
  : null;
// Server-only env never reaches the browser bundle; a public URL lets a local
// server point the browser at its own auth emulator instead of the default port.
const publicAuthEmulatorUrl =
  process.env["NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL"];

if (auth && useEmulator) {
  try {
    const emulator = firebaseEmulatorConfig(
      publicAuthEmulatorUrl
        ? {
            NEXT_PUBLIC_FIREBASE_EMULATOR: "1",
            FIREBASE_AUTH_EMULATOR_URL: publicAuthEmulatorUrl,
          }
        : process.env,
    );
    connectAuthEmulator(auth, emulator.authUrl, {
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

// The first to hear of any change, in this tab or another, so a switch blanks
// the page before a screen can draw the next person.
if (auth && typeof window !== "undefined") {
  onAuthStateChanged(auth, (user) =>
    user ? pagePerson.isFor(user) : pagePerson.signedOut(),
  );
}

export function requireFirebaseAuth(): Auth {
  if (!auth) {
    throw new Error("Firebase Auth has not been initialized");
  }
  return auth;
}
