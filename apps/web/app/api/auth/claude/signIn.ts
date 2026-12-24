import {
  createHash,
  createPublicKey,
  randomBytes,
  verify,
  type JsonWebKey,
} from "crypto";

import { z } from "zod";

import {
  ensureProviderBuilder,
  providerAccountPorts,
  signInWithProvider,
  uidBoundTo,
  uidWithVerifiedEmail,
  type ProviderAccountPorts,
  type ProviderBinding,
  type ProviderRefusal,
} from "@/builders/providerSignIn";
import { oauthRequest } from "@/lib/http/oauthConnection";
import type { SignInErrorReason } from "@/lib/signInErrors";
import { oauthSiteUrl } from "@/lib/siteOrigin";
import { logger } from "@/utils/logger";

/*
 * Continue with Claude: Anthropic is the OpenID provider, Buffalo Projects
 * the client. A person adding the Buffalo connector in Claude lands on our
 * /oauth/authorize with idp_hint=claude; this door signs them in or makes
 * their account, then the ordinary consent screen hands Claude its key.
 * https://platform.claude.com/docs/en/manage-claude/oauth-apps/sign-in-from-your-connector
 */

export const CLAUDE_AUTHORIZE_URL = "https://auth.claude.com/oauth/authorize";
export const CLAUDE_TOKEN_URL = "https://auth.claude.com/v1/oauth/token";
/** The issuer in the callback's `iss` and the ID token's `iss`. */
export const CLAUDE_ISSUER = "https://identity.anthropic.com/users";
const DISCOVERY_URL = `${CLAUDE_ISSUER}/.well-known/openid-configuration`;

/** Browser-bound nonce, PKCE verifier and OIDC nonce for one round trip. */
export const CLAUDE_SIGN_IN_STATE_COOKIE = "claude_signin_state";

export function claudeRedirectUri(): string {
  return `${oauthSiteUrl()}/api/auth/claude/callback`;
}

const random = () => randomBytes(32).toString("base64url");

export function newPkce(): { verifier: string; challenge: string } {
  const verifier = random();
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function newOidcNonce(): string {
  return random();
}

/** Why a Claude sign-in stopped; each maps to `/signin?error=claude_<reason>`. */
export class ClaudeSignInRefused extends Error {
  constructor(readonly reason: SignInErrorReason<"claude">) {
    super(`Claude sign-in refused: ${reason}`);
    this.name = "ClaudeSignInRefused";
  }
}

export interface ClaudeIdentity {
  /** Pairwise per person per Console app; opaque, never parsed. */
  sub: string;
  /** Lowercased A–Z only; Claude may give an Apple relay address. */
  email: string | null;
  /** True only when Claude says so: the claim is `true` or absent. */
  emailVerified: boolean;
  name: string | null;
}

const tokenResponseSchema = z.object({ id_token: z.string().min(1) });

/** Trade the code for the ID token. Claude's access token is never used. */
export async function exchangeClaudeCode(input: {
  code: string;
  verifier: string;
  clientId: string;
  clientSecret: string;
}): Promise<string> {
  const response = await oauthRequest(CLAUDE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      grant_type: "authorization_code",
      code: input.code,
      code_verifier: input.verifier,
      redirect_uri: claudeRedirectUri(),
      client_id: input.clientId,
      client_secret: input.clientSecret,
    }),
  });
  const body: unknown = await response.json().catch(() => null);
  const parsed = tokenResponseSchema.safeParse(body);
  if (!response.ok || !parsed.success) {
    // invalid_grant, invalid_client and so on: logged by code, never the body's secrets.
    const error = z.object({ error: z.string() }).safeParse(body);
    logger.error("Claude token exchange failed", {
      status: response.status,
      error: error.success ? error.data.error : null,
    });
    throw new ClaudeSignInRefused("token_failed");
  }
  return parsed.data.id_token;
}

const jwkSchema = z
  .object({ kty: z.string(), kid: z.string().optional() })
  .passthrough();
const jwksSchema = z.object({ keys: z.array(jwkSchema) });
const discoverySchema = z.object({ jwks_uri: z.string().url() });

type Jwk = z.infer<typeof jwkSchema>;

let cachedKeys: { keys: Jwk[]; at: number } | null = null;
const KEYS_TTL_MS = 60 * 60 * 1000;

/** Claude's signing keys, from its discovery document; `fresh` skips the cache. */
export async function claudeSigningKeys(fresh: boolean): Promise<Jwk[]> {
  if (!fresh && cachedKeys && Date.now() - cachedKeys.at < KEYS_TTL_MS) {
    return cachedKeys.keys;
  }
  const discovery = discoverySchema.parse(
    await (await oauthRequest(DISCOVERY_URL, {})).json(),
  );
  const { keys } = jwksSchema.parse(
    await (await oauthRequest(discovery.jwks_uri, {})).json(),
  );
  cachedKeys = { keys, at: Date.now() };
  return keys;
}

const headerSchema = z.object({ alg: z.string(), kid: z.string() });
const claimsSchema = z.object({
  iss: z.string(),
  sub: z.string().min(1).max(255),
  aud: z.union([z.string(), z.array(z.string())]),
  exp: z.number(),
  nbf: z.number().optional(),
  nonce: z.string().optional(),
  email: z.string().optional(),
  email_verified: z.literal(true).optional(),
  name: z.string().optional(),
});

/** Seconds of clock difference we forgive on exp and nbf. */
const SKEW_SECONDS = 60;
/** The Console app's default; switching it in the Console means changing this. */
const ALGORITHM = "ES256";

/** A JWT segment read against its schema, or null when it isn't one. */
function decodePart<T>(
  part: string | undefined,
  schema: z.ZodType<T>,
): T | null {
  try {
    const parsed = schema.safeParse(
      JSON.parse(Buffer.from(part ?? "", "base64url").toString("utf8")),
    );
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Check the ID token the way the docs require: an ES256 signature by a key
 * in Claude's JWKS (refetched once when the kid is new), our issuer and
 * audience, unexpired, and the nonce we sent. Returns who signed in.
 */
export async function verifyClaudeIdToken(
  idToken: string,
  expected: { clientId: string; nonce: string; now: Date },
  keys: (fresh: boolean) => Promise<Jwk[]> = claudeSigningKeys,
): Promise<ClaudeIdentity> {
  const refused = () => new ClaudeSignInRefused("token_failed");
  const [rawHeader, rawClaims, rawSignature, extra] = idToken.split(".");
  const header = decodePart(rawHeader, headerSchema);
  if (extra !== undefined || !rawSignature || !header) {
    throw refused();
  }
  if (header.alg !== ALGORITHM) {
    throw refused();
  }
  const pick = (set: Jwk[]) =>
    set.find((key) => key.kid === header.kid && key.kty === "EC");
  const jwk = pick(await keys(false)) ?? pick(await keys(true));
  if (!jwk) {
    throw refused();
  }
  const signed = verify(
    "sha256",
    Buffer.from(`${rawHeader}.${rawClaims}`),
    {
      key: createPublicKey({ key: jwk as JsonWebKey, format: "jwk" }),
      dsaEncoding: "ieee-p1363",
    },
    Buffer.from(rawSignature, "base64url"),
  );
  const claims = decodePart(rawClaims, claimsSchema);
  if (!signed || !claims) {
    throw refused();
  }
  const now = Math.floor(expected.now.getTime() / 1000);
  const audiences = [claims.aud].flat();
  if (
    claims.iss !== CLAUDE_ISSUER ||
    !audiences.includes(expected.clientId) ||
    claims.exp + SKEW_SECONDS <= now ||
    (claims.nbf !== undefined && claims.nbf - SKEW_SECONDS > now) ||
    claims.nonce !== expected.nonce
  ) {
    throw refused();
  }
  const email = claims.email?.trim();
  return {
    sub: claims.sub,
    // The docs: lowercase A–Z only, nothing else normalized.
    email: email ? email.replace(/[A-Z]/gu, (c) => c.toLowerCase()) : null,
    emailVerified: claims.email_verified === true,
    name: claims.name?.trim() || null,
  };
}

/** The handle a new Builder is offered first: the person's name, else their address. */
function claudeHandle(identity: ClaudeIdentity): string {
  const from = (identity.name ?? identity.email?.split("@")[0] ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, 25);
  return from.length >= 3 ? from : "builder";
}

/**
 * After the ID token checks out: the account, its Builder and its token.
 *
 * The account is the one bound to this Claude sub, else the one with the
 * same address when Claude has verified it, else a new one. Never a new
 * account on an address Claude hasn't verified (no one waits on another's
 * address). The Builder is made here because an agent's key is only good for
 * an account with one, and the connector is why most people arrive.
 */
export async function completeClaudeSignIn(
  identity: ClaudeIdentity,
  ports: ProviderAccountPorts = providerAccountPorts(),
): Promise<{ customToken: string }> {
  const binding: ProviderBinding = { field: "claudeSub", id: identity.sub };
  const refuse = (reason: ProviderRefusal) => new ClaudeSignInRefused(reason);
  const { uid, customToken } = await signInWithProvider(
    {
      provider: "Claude",
      binding,
      refuse,
      findAccount: async () => {
        const bound = await uidBoundTo(ports.db, binding);
        if (bound) {
          return bound;
        }
        if (!identity.email || !identity.emailVerified) {
          throw new ClaudeSignInRefused("unverified_email");
        }
        return uidWithVerifiedEmail(ports.auth, identity.email, refuse);
      },
      newUser: {
        // Admin createUser skips fields left undefined.
        email: identity.email ?? undefined,
        emailVerified: true,
        displayName: identity.name ?? undefined,
      },
    },
    ports,
  );
  const handle = claudeHandle(identity);
  await ensureProviderBuilder(
    uid,
    {
      name:
        identity.name ?? identity.email?.split("@")[0] ?? "Someone in Buffalo",
      email: identity.email ?? "",
    },
    { handle, base: handle },
    ports,
  );
  return { customToken };
}
