import type * as FirebaseAuth from "firebase/auth";

let firebaseAuth: Promise<typeof FirebaseAuth> | undefined;

/**
 * Return the signed-in user's Firebase ID token, or null when signed out.
 * Firebase Auth loads on first call so importers do not ship it up front.
 */
export async function getIdToken(): Promise<string | null> {
  firebaseAuth ??= import("firebase/auth");
  const currentUser = (await firebaseAuth).getAuth().currentUser;
  return currentUser ? currentUser.getIdToken() : null;
}
