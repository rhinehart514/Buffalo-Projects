"use client";

// The signed-in person on public pages, through the app's own Firebase
// client (emulator-aware), so islands never touch an uninitialized default app.

import type { User } from "firebase/auth";

import { getIdToken } from "@/lib/http/getIdToken";

export async function currentIdToken(): Promise<string | null> {
  return getIdToken();
}

/**
 * Firebase Auth loads when something first watches, not with the page: these
 * islands sit on every job, event and organization page, where most visitors
 * are signed out.
 */
export function watchSignedIn(
  callback: (user: User | null) => void,
): () => void {
  let stopped = false;
  let stop: (() => void) | undefined;
  void Promise.all([
    import("firebase/auth"),
    import("@/services/firebaseAuthClient"),
  ]).then(
    ([{ onAuthStateChanged }, { auth }]) => {
      if (stopped) {
        return;
      }
      if (!auth) {
        callback(null);
        return;
      }
      stop = onAuthStateChanged(auth, callback);
    },
    () => {
      // Auth didn't load (offline, a blocked script): nobody is signed in
      // as far as this page can tell.
      if (!stopped) {
        callback(null);
      }
    },
  );
  return () => {
    stopped = true;
    stop?.();
  };
}
