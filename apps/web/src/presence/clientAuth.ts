"use client";

// The signed-in person on public pages, through the app's own Firebase
// client (emulator-aware), so islands never touch an uninitialized default app.

import { onAuthStateChanged, type User } from "firebase/auth";

import { getIdToken } from "@/lib/http/getIdToken";
import { auth } from "@/services/firebaseAuthClient";

export async function currentIdToken(): Promise<string | null> {
  return getIdToken();
}

export function watchSignedIn(
  callback: (user: User | null) => void,
): () => void {
  if (!auth) {
    callback(null);
    return () => undefined;
  }
  return onAuthStateChanged(auth, callback);
}
