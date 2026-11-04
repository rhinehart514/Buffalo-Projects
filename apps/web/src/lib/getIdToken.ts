interface TokenSession {
  authStateReady(): Promise<void>;
  readonly currentUser: { getIdToken(): Promise<string> } | null;
}

/** A lazy token reader shares the application's configured Firebase client.
 * Restored sessions must settle before a public route asks for its token. */
export function createTokenReader(
  loadClient: () => Promise<TokenSession | null>,
) {
  let client: Promise<TokenSession | null> | undefined;
  return async (): Promise<string | null> => {
    client ??= loadClient();
    const auth = await client;
    if (!auth) {
      return null;
    }
    await auth.authStateReady();
    return auth.currentUser ? auth.currentUser.getIdToken() : null;
  };
}
export const getIdToken = createTokenReader(async () => {
  const { auth } = await import("../services/firebase");
  return auth;
});
