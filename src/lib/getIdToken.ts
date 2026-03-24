/**
 * Get the current user's Firebase ID token.
 * Dynamically imports firebase/auth to avoid bundling on server.
 * Returns null if no user is signed in.
 */
export async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}
