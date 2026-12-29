"use client";

// The signed-in person on public pages, through the app's own Firebase
// client (emulator-aware), so islands never touch an uninitialized default app.

import type { User } from "firebase/auth";

import { pagePerson } from "./pagePerson";

type Listen = (callback: (user: User | null) => void) => () => void;

/** Null when the app has no Firebase settings, so nobody can sign in. */
async function loadFirebaseAuth(): Promise<Listen | null> {
  const [{ onAuthStateChanged }, { auth }] = await Promise.all([
    import("firebase/auth"),
    import("@/services/firebaseAuthClient"),
  ]);
  return auth
    ? (callback) =>
        onAuthStateChanged(auth, (user) => {
          if (!user || pagePerson.isFor(user)) {
            callback(user);
          }
        })
    : null;
}

/**
 * Firebase Auth loads when something first watches, not with the page: these
 * islands sit on every job, event and organization page, where most visitors
 * are signed out.
 */
export function watchSignedIn(
  callback: (user: User | null) => void,
  load: () => Promise<Listen | null> = loadFirebaseAuth,
): () => void {
  let stopped = false;
  let stop: (() => void) | undefined;
  void load().then(
    (listen) => {
      if (stopped) {
        return;
      }
      if (!listen) {
        callback(null);
        return;
      }
      stop = listen(callback);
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
