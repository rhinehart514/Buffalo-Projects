import { pagePerson } from "./pagePerson";

interface TokenSession {
  authStateReady(): Promise<void>;
  readonly currentUser: {
    readonly uid?: string;
    getIdToken(): Promise<string>;
  } | null;
}

/** A lazy token reader shares the application's configured Firebase client.
 * Restored sessions must settle before a public route asks for its token.
 * `isFor` says whether this page may act as that person: work begun by the
 * last one never goes out as the next. */
export function createTokenReader<Session extends TokenSession>(
  loadClient: () => Promise<Session | null>,
  isFor: (user: NonNullable<Session["currentUser"]>) => boolean = () => true,
) {
  let client: Promise<Session | null> | undefined;
  return async (
    options: {
      expectedUid?: string;
      changedMessage?: string;
      requiredMessage?: string;
    } = {},
  ): Promise<string | null> => {
    client ??= loadClient();
    const auth = await client;
    if (!auth) {
      return null;
    }
    await auth.authStateReady();
    const user: Session["currentUser"] = auth.currentUser;
    if (!user || !isFor(user)) {
      return null;
    }
    if (options.expectedUid && user.uid !== options.expectedUid) {
      throw new Error(options.requiredMessage ?? "Sign in again to continue.");
    }
    const token = await user.getIdToken();
    if (auth.currentUser !== user) {
      if (options.changedMessage) {
        throw new Error(options.changedMessage);
      }
      return null;
    }
    return token;
  };
}
export const getIdToken = createTokenReader(async () => {
  const { auth } = await import("@/services/firebaseAuthClient");
  return auth;
}, pagePerson.isFor);
