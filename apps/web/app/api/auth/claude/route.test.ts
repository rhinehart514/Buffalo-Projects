import { generateKeyPairSync, sign, type KeyObject } from "crypto";

import type { Auth, UserRecord } from "firebase-admin/auth";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { GET as callback } from "./callback/route";
import { POST as complete } from "./complete/route";
import { GET as start } from "./route";
import {
  CLAUDE_ISSUER,
  completeClaudeSignIn,
  verifyClaudeIdToken,
  type ClaudeIdentity,
} from "./signIn";

import type { ProviderAccountPorts } from "@/builders/providerSignIn";
import { isClaudeConnectorReturn, offerClaudeDoor } from "@/lib/claudeDoor";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const SITE = "https://buffaloprojects.com";
const CLIENT_ID = "clid_test";
const JWKS_URI = `${CLAUDE_ISSUER}/jwks.json`;
const KID = "key-1";

const signing = generateKeyPairSync("ec", { namedCurve: "P-256" });
const stranger = generateKeyPairSync("ec", { namedCurve: "P-256" });

interface TokenHeader {
  alg: string;
  kid: string;
}

interface TokenClaims {
  iss: string;
  aud: string;
  sub: string;
  exp: number;
  nonce?: string | undefined;
  email?: string | undefined;
  email_verified?: true | undefined;
  name?: string | undefined;
}

function encode(value: TokenHeader | TokenClaims): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function idToken(
  claims: TokenClaims,
  key: KeyObject = signing.privateKey,
  header: TokenHeader = { alg: "ES256", kid: KID },
) {
  const body = `${encode(header)}.${encode(claims)}`;
  const signature = sign("sha256", Buffer.from(body), {
    key,
    dsaEncoding: "ieee-p1363",
  }).toString("base64url");
  return `${body}.${signature}`;
}

const jwks = () => ({
  keys: [
    {
      ...signing.publicKey.export({ format: "jwk" }),
      kty: "EC",
      kid: KID,
      alg: "ES256",
    },
  ],
});

const exchangeSchema = z.object({
  grant_type: z.string(),
  code: z.string(),
  code_verifier: z.string(),
  redirect_uri: z.string(),
  client_id: z.string(),
  client_secret: z.string(),
});

/** Claude's token endpoint and keys; the ID token echoes the nonce sent. */
function serveClaude(
  sentNonce: () => string,
  tweak: Partial<TokenClaims> = {},
) {
  const exchanges: Array<z.infer<typeof exchangeSchema>> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "https://auth.claude.com/v1/oauth/token") {
        exchanges.push(exchangeSchema.parse(JSON.parse(String(init?.body))));
        return Response.json({
          access_token: "unused",
          token_type: "Bearer",
          id_token: idToken({
            iss: CLAUDE_ISSUER,
            aud: CLIENT_ID,
            sub: "pairwise-1",
            exp: Math.floor(Date.now() / 1000) + 600,
            nonce: sentNonce(),
            email: "ada@example.com",
            email_verified: true,
            ...tweak,
          }),
        });
      }
      if (url === `${CLAUDE_ISSUER}/.well-known/openid-configuration`) {
        return Response.json({ issuer: CLAUDE_ISSUER, jwks_uri: JWKS_URI });
      }
      if (url === JWKS_URI) {
        return Response.json(jwks());
      }
      throw new Error(`Unexpected fetch ${url}`);
    }),
  );
  return exchanges;
}

/** Start the door, then come back from Claude in the same browser. */
async function roundTrip(
  query: string,
  back: { iss?: string; error?: string },
  tweak: Partial<TokenClaims> = {},
) {
  const begun = start(new NextRequest(`${SITE}/api/auth/claude${query}`));
  const authorize = new URL(begun.headers.get("location")!);
  const exchanges = serveClaude(
    () => authorize.searchParams.get("nonce")!,
    tweak,
  );
  const cookie = begun.cookies.get("claude_signin_state")!.value;
  const params = new URLSearchParams({
    code: "abc",
    state: authorize.searchParams.get("state")!,
    iss: back.iss ?? CLAUDE_ISSUER,
  });
  if (back.error) {
    params.set("error", back.error);
  }
  const response = await callback(
    new NextRequest(`${SITE}/api/auth/claude/callback?${params.toString()}`, {
      headers: { cookie: `claude_signin_state=${cookie}` },
    }),
  );
  return { exchanges, response };
}

function landing(response: Response) {
  return new URL(response.headers.get("location")!);
}

beforeEach(() => {
  vi.stubEnv("CLAUDE_SIGNIN_CLIENT_ID", CLIENT_ID);
  vi.stubEnv("CLAUDE_SIGNIN_CLIENT_SECRET", "secret");
  vi.stubEnv("OAUTH_STATE_SECRET", "state-secret");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("GET /api/auth/claude", () => {
  it("sends the person to Claude with PKCE, a nonce and only who-you-are scopes", () => {
    const response = start(new NextRequest(`${SITE}/api/auth/claude`));
    const location = landing(response);
    expect(location.origin + location.pathname).toBe(
      "https://auth.claude.com/oauth/authorize",
    );
    expect(Object.fromEntries(location.searchParams)).toMatchObject({
      response_type: "code",
      client_id: CLIENT_ID,
      redirect_uri: `${SITE}/api/auth/claude/callback`,
      scope: "openid email profile",
      code_challenge_method: "S256",
    });
    expect(location.searchParams.get("nonce")).toBeTruthy();
    expect(location.searchParams.get("code_challenge")).toBeTruthy();
    expect(
      response.cookies.get("claude_signin_state")?.value.split("."),
    ).toHaveLength(3);
  });

  it("says so on the sign-in page when the door is not set up", () => {
    vi.stubEnv("CLAUDE_SIGNIN_CLIENT_SECRET", "");
    const location = landing(start(new NextRequest(`${SITE}/api/auth/claude`)));
    expect(location.pathname).toBe("/signin");
    expect(location.searchParams.get("error")).toBe("claude_not_configured");
  });
});

describe("GET /api/auth/claude/callback", () => {
  it("rejects a callback from another issuer before trading the code", async () => {
    const { exchanges, response } = await roundTrip("", {
      iss: "https://evil.example",
    });
    expect(landing(response).searchParams.get("error")).toBe(
      "claude_invalid_state",
    );
    expect(exchanges).toHaveLength(0);
  });

  it("rejects a state replayed from another browser", async () => {
    const begun = start(new NextRequest(`${SITE}/api/auth/claude`));
    const state = landing(begun).searchParams.get("state")!;
    const params = new URLSearchParams({
      code: "abc",
      state,
      iss: CLAUDE_ISSUER,
    });
    const response = await callback(
      new NextRequest(`${SITE}/api/auth/claude/callback?${params.toString()}`, {
        headers: { cookie: "claude_signin_state=a.b.c" },
      }),
    );
    expect(landing(response).searchParams.get("error")).toBe(
      "claude_invalid_state",
    );
  });

  it("sends a declined sign-in back to every other way in, keeping where it was going", async () => {
    const consent = "/oauth/authorize?client_id=c1&idp_hint=claude";
    const { exchanges, response } = await roundTrip(
      `?redirect=${encodeURIComponent(consent)}`,
      { error: "access_denied" },
    );
    const location = landing(response);
    expect(location.pathname).toBe("/signin");
    expect(location.searchParams.get("error")).toBe("claude_denied");
    expect(location.searchParams.get("redirect")).toBe(consent);
    expect(exchanges).toHaveLength(0);
  });

  it("trades the code with PKCE and refuses an ID token carrying another nonce", async () => {
    const { exchanges, response } = await roundTrip(
      "",
      {},
      { nonce: "replayed" },
    );
    expect(exchanges[0]).toMatchObject({
      grant_type: "authorization_code",
      code: "abc",
      client_id: CLIENT_ID,
      client_secret: "secret",
      redirect_uri: `${SITE}/api/auth/claude/callback`,
    });
    expect(exchanges[0]?.code_verifier.length).toBeGreaterThan(40);
    expect(landing(response).searchParams.get("error")).toBe(
      "claude_token_failed",
    );
  });
});

describe("POST /api/auth/claude/complete", () => {
  it("hands the token over once", async () => {
    const handed = await complete(
      new NextRequest(`${SITE}/api/auth/claude/complete`, {
        method: "POST",
        headers: { cookie: "claude_firebase_handoff=token-for-uid-1" },
      }),
    );
    expect(await handed.json()).toEqual({ customToken: "token-for-uid-1" });
    expect(handed.headers.get("set-cookie")).toContain(
      "claude_firebase_handoff=;",
    );
  });
});

interface FakeUser {
  uid: string;
  email?: string;
  emailVerified: boolean;
  disabled: boolean;
}

/** Firebase as a fixture: Firestore in memory and a map of Auth users. */
function accounts() {
  const { db } = createFirestoreFixture();
  const users = new Map<string, FakeUser>();
  const record = (user: FakeUser) =>
    Object.assign(Object.create(null) as UserRecord, user);
  const notFound = () =>
    Object.assign(new Error("not found"), { code: "auth/user-not-found" });
  const auth: ProviderAccountPorts["auth"] = {
    getUserByEmail: async (email: string) => {
      const found = [...users.values()].find((user) => user.email === email);
      if (!found) {
        throw notFound();
      }
      return record(found);
    },
    getUser: async (uid: string) => {
      const found = users.get(uid);
      if (!found) {
        throw notFound();
      }
      return record(found);
    },
    createUser: async (input: Parameters<Auth["createUser"]>[0]) => {
      const user: FakeUser = {
        uid: `uid-${users.size + 1}`,
        email: input.email ?? "",
        emailVerified: input.emailVerified === true,
        disabled: false,
      };
      users.set(user.uid, user);
      return record(user);
    },
    deleteUser: async (uid: string) => {
      users.delete(uid);
    },
    createCustomToken: async (uid: string) => `token-for-${uid}`,
  };
  const ports: ProviderAccountPorts = {
    db,
    auth,
    createBuilder: async (uid, handle, builder) => {
      await db
        .collection("builders")
        .doc(uid)
        .set({ ...builder, handle });
    },
  };
  return { db, users, ports };
}

const ada: ClaudeIdentity = {
  sub: "pairwise-1",
  email: "ada@example.com",
  emailVerified: true,
  name: "Ada Lovelace",
};

describe("completeClaudeSignIn", () => {
  it("makes a new account and a private Builder, bound to the Claude sub", async () => {
    const { db, users, ports } = accounts();
    await expect(completeClaudeSignIn(ada, ports)).resolves.toEqual({
      customToken: "token-for-uid-1",
    });
    expect(users.get("uid-1")).toMatchObject({
      email: "ada@example.com",
      emailVerified: true,
    });
    expect((await db.collection("users").doc("uid-1").get()).data()).toEqual({
      claudeSub: "pairwise-1",
    });
    expect(
      (await db.collection("builders").doc("uid-1").get()).data(),
    ).toMatchObject({
      handle: "ada-lovelace",
      name: "Ada Lovelace",
      privacy: "private",
    });
  });

  it("signs a returning person into the account bound to their sub, whatever its address now", async () => {
    const { db, users, ports } = accounts();
    users.set("existing", {
      uid: "existing",
      emailVerified: true,
      disabled: false,
    });
    await db
      .collection("users")
      .doc("existing")
      .set({ claudeSub: "pairwise-1" });
    await db.collection("builders").doc("existing").set({ handle: "ada" });
    await expect(
      completeClaudeSignIn({ ...ada, email: "new@example.com" }, ports),
    ).resolves.toEqual({ customToken: "token-for-existing" });
    expect(users.size).toBe(1);
  });

  it("binds to the account with the same verified address", async () => {
    const { db, users, ports } = accounts();
    users.set("by-email", {
      uid: "by-email",
      email: "ada@example.com",
      emailVerified: true,
      disabled: false,
    });
    await db.collection("builders").doc("by-email").set({ handle: "ada" });
    await completeClaudeSignIn(ada, ports);
    expect((await db.collection("users").doc("by-email").get()).data()).toEqual(
      { claudeSub: "pairwise-1" },
    );
    expect(users.size).toBe(1);
  });

  it("never binds into an account whose own address is unverified", async () => {
    const { users, ports } = accounts();
    users.set("squatter", {
      uid: "squatter",
      email: "ada@example.com",
      emailVerified: false,
      disabled: false,
    });
    await expect(completeClaudeSignIn(ada, ports)).rejects.toThrow(
      /email_exists/u,
    );
  });

  it("makes no account from an address Claude hasn't verified", async () => {
    const { users, ports } = accounts();
    await expect(
      completeClaudeSignIn({ ...ada, emailVerified: false }, ports),
    ).rejects.toThrow(/unverified_email/u);
    expect(users.size).toBe(0);
  });

  it("refuses an account already bound to another Claude account", async () => {
    const { db, users, ports } = accounts();
    users.set("taken", {
      uid: "taken",
      email: "ada@example.com",
      emailVerified: true,
      disabled: false,
    });
    await db
      .collection("users")
      .doc("taken")
      .set({ claudeSub: "someone-else" });
    await expect(completeClaudeSignIn(ada, ports)).rejects.toThrow(
      /email_exists/u,
    );
  });

  it("hands off nothing for a suspended Builder", async () => {
    const { db, users, ports } = accounts();
    users.set("s", { uid: "s", emailVerified: true, disabled: false });
    await db.collection("users").doc("s").set({ claudeSub: "pairwise-1" });
    await db
      .collection("builders")
      .doc("s")
      .set({ handle: "s", status: "suspended" });
    await expect(completeClaudeSignIn(ada, ports)).rejects.toThrow(
      /unavailable/u,
    );
  });
});

describe("verifyClaudeIdToken", () => {
  const now = new Date();
  const good: TokenClaims = {
    iss: CLAUDE_ISSUER,
    aud: CLIENT_ID,
    sub: "s",
    exp: Math.floor(now.getTime() / 1000) + 600,
    nonce: "n",
    email: "Mixed@Case.com",
    email_verified: true,
  };
  const check = (token: string) =>
    verifyClaudeIdToken(
      token,
      { clientId: CLIENT_ID, nonce: "n", now },
      async () => jwks().keys,
    );

  it("reads who signed in, lowercasing only A–Z", async () => {
    await expect(check(idToken(good))).resolves.toEqual({
      sub: "s",
      email: "mixed@case.com",
      emailVerified: true,
      name: null,
    });
  });

  it.each([
    ["another key", idToken(good, stranger.privateKey)],
    ["another audience", idToken({ ...good, aud: "clid_other" })],
    ["another issuer", idToken({ ...good, iss: "https://evil.example" })],
    ["an expired token", idToken({ ...good, exp: good.exp - 1200 })],
    ["alg none", idToken(good, signing.privateKey, { alg: "none", kid: KID })],
    [
      "an unknown kid",
      idToken(good, signing.privateKey, { alg: "ES256", kid: "other" }),
    ],
  ])("refuses %s", async (_, token) => {
    await expect(check(token)).rejects.toThrow(/token_failed/u);
  });
});

describe("offering the door", () => {
  it("shows only to people Claude sent until it is opened to everyone", () => {
    expect(offerClaudeDoor(true)).toBe(true);
    expect(offerClaudeDoor(false)).toBe(false);
    vi.stubEnv("CLAUDE_SIGNIN_OPEN", "1");
    expect(offerClaudeDoor(false)).toBe(true);
    vi.stubEnv("CLAUDE_SIGNIN_CLIENT_ID", "");
    expect(offerClaudeDoor(true)).toBe(false);
  });

  it("knows a connector sign-in Claude started", () => {
    expect(
      isClaudeConnectorReturn("/oauth/authorize?idp_hint=claude&x=1"),
    ).toBe(true);
    expect(isClaudeConnectorReturn("/oauth/authorize?x=1")).toBe(false);
    expect(isClaudeConnectorReturn("/projects?idp_hint=claude")).toBe(false);
  });
});
