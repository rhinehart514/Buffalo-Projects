import { createHash } from "node:crypto";

import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { OAuthError, parseAuthorizeRequest } from "@/projectRecord/oauth";
import {
  clientForAuthorize,
  exchangeAuthorizationCode,
  issueAuthorizationCode,
  registerOAuthClient,
} from "@/projectRecord/oauthStore";
import {
  leaveProjectRecords,
  listAgentKeys,
  revokeAgentKey,
  verifyAgentKey,
} from "@/projectRecord/store";

/** Signing in from an agent, end to end: register, approve, trade, use, revoke. */

const SITE = "https://buffaloprojects.com";
const REDIRECT = "https://claude.ai/api/mcp/auth_callback";
const VERIFIER = "v".repeat(64);
const CHALLENGE = createHash("sha256").update(VERIFIER).digest("base64url");
const now = new Date(Date.UTC(2026, 11, 8, 12));
const active = async () => true;

let db: Firestore;

beforeAll(() => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-oauth"),
  );
});
afterAll(async () => {
  await db.terminate();
});

function authorizeFor(clientId: string, redirectUri = REDIRECT) {
  return parseAuthorizeRequest(
    new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      code_challenge: CHALLENGE,
      code_challenge_method: "S256",
      state: "s1",
    }),
    SITE,
  );
}

describe("sign in from an agent", () => {
  it("turns one approval into one working agent key the person can revoke", async () => {
    const client = await registerOAuthClient(
      db,
      { name: "Claude", redirectUris: [REDIRECT] },
      now,
    );
    const request = authorizeFor(client.id);
    await expect(clientForAuthorize(db, request)).resolves.toMatchObject({
      name: "Claude",
    });
    const code = await issueAuthorizationCode(db, request, "o-ana", now);

    const issued = await exchangeAuthorizationCode(
      db,
      {
        code,
        clientId: client.id,
        redirectUri: REDIRECT,
        codeVerifier: VERIFIER,
      },
      now,
      active,
    );
    expect(issued.token).toMatch(/^bpk_/u);
    const grant = await verifyAgentKey(db, issued.token, now);
    expect(grant).toMatchObject({
      principalId: "o-ana",
      scopes: ["read", "record", "sources", "team"],
      actor: { kind: "agent", label: "Claude (signed in)" },
    });

    // A code is good once.
    await expect(
      exchangeAuthorizationCode(
        db,
        {
          code,
          clientId: client.id,
          redirectUri: REDIRECT,
          codeVerifier: VERIFIER,
        },
        now,
        active,
      ),
    ).rejects.toBeInstanceOf(OAuthError);

    // It is an ordinary key: listed, and off when switched off.
    const keys = await listAgentKeys(db, "o-ana");
    const listed = keys.find((key) => key.label === "Claude (signed in)");
    expect(listed).toBeDefined();
    await revokeAgentKey(db, "o-ana", listed!.id, now);
    await expect(verifyAgentKey(db, issued.token, now)).resolves.toBeNull();
  });

  it("burns a code on a wrong verifier, client, redirect or after five minutes", async () => {
    const client = await registerOAuthClient(
      db,
      { name: "Cursor", redirectUris: [REDIRECT] },
      now,
    );
    const other = await registerOAuthClient(
      db,
      { name: "Other", redirectUris: [REDIRECT] },
      now,
    );
    const attempts = [
      {
        clientId: client.id,
        redirectUri: REDIRECT,
        codeVerifier: "w".repeat(64),
        at: now,
      },
      {
        clientId: other.id,
        redirectUri: REDIRECT,
        codeVerifier: VERIFIER,
        at: now,
      },
      {
        clientId: client.id,
        redirectUri: `${REDIRECT}/x`,
        codeVerifier: VERIFIER,
        at: now,
      },
      {
        clientId: client.id,
        redirectUri: REDIRECT,
        codeVerifier: VERIFIER,
        at: new Date(now.getTime() + 5 * 60_000 + 1),
      },
    ];
    for (const { at, ...attempt } of attempts) {
      const code = await issueAuthorizationCode(
        db,
        authorizeFor(client.id),
        "o-bo",
        now,
      );
      await expect(
        exchangeAuthorizationCode(db, { code, ...attempt }, at, active),
      ).rejects.toBeInstanceOf(OAuthError);
      // Even the right answer fails after a wrong one: the code is gone.
      await expect(
        exchangeAuthorizationCode(
          db,
          {
            code,
            clientId: client.id,
            redirectUri: REDIRECT,
            codeVerifier: VERIFIER,
          },
          now,
          active,
        ),
      ).rejects.toBeInstanceOf(OAuthError);
    }
    expect(await listAgentKeys(db, "o-bo")).toEqual([]);
  });

  it("refuses a redirect the client never registered and an unknown client", async () => {
    const client = await registerOAuthClient(
      db,
      { name: "VS Code", redirectUris: [REDIRECT] },
      now,
    );
    await expect(
      clientForAuthorize(
        db,
        authorizeFor(client.id, "https://evil.example/cb"),
      ),
    ).rejects.toBeInstanceOf(OAuthError);
    await expect(
      clientForAuthorize(db, authorizeFor("bpc_doesnotexistatall00")),
    ).rejects.toBeInstanceOf(OAuthError);
  });

  it("never turns a code into a key once the account is closing", async () => {
    const client = await registerOAuthClient(
      db,
      { name: "Claude", redirectUris: [REDIRECT] },
      now,
    );
    const trade = (code: string, holderActive = active) =>
      exchangeAuthorizationCode(
        db,
        {
          code,
          clientId: client.id,
          redirectUri: REDIRECT,
          codeVerifier: VERIFIER,
        },
        now,
        holderActive,
      );

    // Approved, then the account starts closing before the app trades the code.
    const closing = await issueAuthorizationCode(
      db,
      authorizeFor(client.id),
      "o-cy",
      now,
    );
    await expect(trade(closing, async () => false)).rejects.toBeInstanceOf(
      OAuthError,
    );

    // Approved, then deletion runs: the waiting code is gone with the keys.
    const waiting = await issueAuthorizationCode(
      db,
      authorizeFor(client.id),
      "o-cy",
      now,
    );
    await leaveProjectRecords(db, "o-cy", now);
    await expect(trade(waiting)).rejects.toBeInstanceOf(OAuthError);
    expect(await listAgentKeys(db, "o-cy")).toEqual([]);
  });
});
