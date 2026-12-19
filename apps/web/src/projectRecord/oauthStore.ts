import { createHash, randomBytes } from "node:crypto";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import {
  CODE_TTL_MS,
  keyLabelFor,
  OAUTH_SCOPES,
  OAuthError,
  pkceMatches,
  redirectMatches,
  type AuthorizeRequest,
  type RegisteredClient,
} from "./oauth";
import { mintAgentKey } from "./store";

import { logAccountStep } from "@/ops/mcpUsage";

/*
 * Storage for signing in from an agent. A client is public (no secret) and
 * holds only its name and redirects. A code is stored by its hash, belongs
 * to one person, one client and one redirect, and is deleted when it is
 * traded or found expired.
 */

const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");

const clientSchema = z.object({
  id: z.string(),
  name: z.string(),
  redirectUris: z.array(z.string()),
  createdAt: z.string(),
});

const codeSchema = z.object({
  clientId: z.string(),
  redirectUri: z.string(),
  codeChallenge: z.string(),
  holderId: z.string(),
  expiresAt: z.string(),
});

export async function registerOAuthClient(
  db: Firestore,
  input: { name: string; redirectUris: string[] },
  now: Date,
): Promise<RegisteredClient> {
  const client: RegisteredClient = {
    id: `bpc_${randomBytes(16).toString("base64url")}`,
    name: input.name,
    redirectUris: input.redirectUris,
    createdAt: now.toISOString(),
  };
  await db
    .collection(RECORD_COLLECTIONS.oauthClients)
    .doc(client.id)
    .create(client);
  return client;
}

export async function getOAuthClient(
  db: Firestore,
  clientId: string,
): Promise<RegisteredClient | null> {
  if (!/^bpc_[A-Za-z0-9_-]{16,40}$/u.test(clientId)) {
    return null;
  }
  const snap = await db
    .collection(RECORD_COLLECTIONS.oauthClients)
    .doc(clientId)
    .get();
  const parsed = clientSchema.safeParse(snap.data());
  return snap.exists && parsed.success ? parsed.data : null;
}

/**
 * The client named in an authorize request, if its redirect is one it
 * registered. Otherwise nothing may be sent to that redirect at all.
 */
export async function clientForAuthorize(
  db: Firestore,
  request: AuthorizeRequest,
): Promise<RegisteredClient> {
  const client = await getOAuthClient(db, request.clientId);
  if (!client) {
    throw new OAuthError(
      "invalid_client",
      "This app isn't registered here. Remove the connection in your app and add it again.",
    );
  }
  if (
    !client.redirectUris.some((uri) =>
      redirectMatches(uri, request.redirectUri),
    )
  ) {
    throw new OAuthError(
      "invalid_request",
      "This app asked to send you somewhere it didn't register. Remove the connection in your app and add it again.",
    );
  }
  return client;
}

/** A person said yes: a one-time code for this client, redirect and challenge. */
export async function issueAuthorizationCode(
  db: Firestore,
  request: AuthorizeRequest,
  holderId: string,
  now: Date,
): Promise<string> {
  const code = randomBytes(32).toString("base64url");
  await db
    .collection(RECORD_COLLECTIONS.oauthCodes)
    .doc(sha256(code))
    .create({
      clientId: request.clientId,
      redirectUri: request.redirectUri,
      codeChallenge: request.codeChallenge,
      holderId,
      expiresAt: new Date(now.getTime() + CODE_TTL_MS).toISOString(),
    });
  return code;
}

/**
 * Trade a code for an agent key. The code is gone after the first try,
 * right or wrong, so a stolen code that loses the race is worthless.
 */
export async function exchangeAuthorizationCode(
  db: Firestore,
  input: {
    code: string;
    clientId: string;
    redirectUri: string;
    codeVerifier: string;
  },
  now: Date,
  /** Whether the person who approved can still hold keys: not deleting, not disabled. */
  holderActive: (holderId: string) => Promise<boolean>,
): Promise<{ token: string; scope: string }> {
  const ref = db
    .collection(RECORD_COLLECTIONS.oauthCodes)
    .doc(sha256(input.code));
  const stored = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      return null;
    }
    tx.delete(ref);
    const parsed = codeSchema.safeParse(snap.data());
    return parsed.success ? parsed.data : null;
  });
  if (
    !stored ||
    Date.parse(stored.expiresAt) <= now.getTime() ||
    stored.clientId !== input.clientId ||
    stored.redirectUri !== input.redirectUri ||
    !pkceMatches(input.codeVerifier, stored.codeChallenge)
  ) {
    throw new OAuthError(
      "invalid_grant",
      "This code is expired, used, or doesn't match. Sign in again.",
    );
  }
  if (!(await holderActive(stored.holderId))) {
    throw new OAuthError(
      "invalid_grant",
      "The account that approved this is closed or closing.",
    );
  }
  const client = await getOAuthClient(db, stored.clientId);
  if (!client) {
    throw new OAuthError("invalid_client", "This app is no longer registered.");
  }
  const { token } = await mintAgentKey(
    db,
    stored.holderId,
    {
      label: keyLabelFor(client.name),
      scopes: [...OAUTH_SCOPES],
      projectIds: null,
    },
    now,
  );
  logAccountStep("keyCreated", stored.holderId, "app");
  return { token, scope: OAUTH_SCOPES.join(" ") };
}
