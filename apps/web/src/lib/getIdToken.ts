import { getAuth } from "firebase/auth";

/** Return the signed-in user's Firebase ID token, or null when signed out. */
export async function getIdToken(): Promise<string | null> {
  const currentUser = getAuth().currentUser;
  return currentUser ? currentUser.getIdToken() : null;
}
