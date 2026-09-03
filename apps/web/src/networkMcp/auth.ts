import { z } from "zod";

import {
  networkMcpScopeSchema as scopeSchema,
  type NetworkMcpScope,
} from "./contracts";

const MAX_CLOCK_SKEW_SECONDS = 60;

const urlClaimSchema = z.string().trim().url();

/**
 * Claims expected from an upstream, cryptographically verified OAuth/JWT
 * verifier. This schema does not verify signatures and intentionally does not
 * implement an issuer or OAuth provider.
 */
export const verifiedAccessTokenClaimsSchema = z
  .object({
    iss: urlClaimSchema,
    sub: z.string().trim().min(1).max(200),
    aud: z.union([urlClaimSchema, z.array(urlClaimSchema).min(1).max(8)]),
    exp: z.number().int().positive(),
    iat: z.number().int().nonnegative().optional(),
    nbf: z.number().int().nonnegative().optional(),
    client_id: z.string().trim().min(1).max(200),
    scope: z.string().trim().max(2_000).optional(),
    resource: urlClaimSchema.optional(),
  })
  .passthrough();
export type VerifiedAccessTokenClaims = z.infer<
  typeof verifiedAccessTokenClaimsSchema
>;

export const protectedResourceMetadataSchema = z
  .object({
    resource: z.string().trim().url(),
    authorization_servers: z.array(z.string().trim().url()).min(1).max(10),
    scopes_supported: z.array(scopeSchema).max(6),
    bearer_methods_supported: z.array(z.literal("header")).min(1).max(1),
  })
  .strict();
export type ProtectedResourceMetadata = z.infer<
  typeof protectedResourceMetadataSchema
>;

export type AccessTokenValidationFailure =
  | "malformed_claims"
  | "resource_invalid"
  | "audience_missing"
  | "audience_mismatch"
  | "resource_claim_mismatch"
  | "issuer_mismatch"
  | "subject_missing"
  | "client_missing"
  | "expired"
  | "not_yet_valid"
  | "scope_missing"
  | "scope_invalid";

export interface ValidatedAccessToken {
  readonly subject: string;
  readonly clientId: string;
  readonly scopes: readonly NetworkMcpScope[];
  readonly resource: string;
  readonly expiresAt: number;
  readonly issuer: string;
}

export interface AccessTokenValidationResult {
  readonly valid: boolean;
  readonly token?: ValidatedAccessToken;
  readonly reason?: AccessTokenValidationFailure;
}

/**
 * RFC 8707 resource comparison: fragments are not part of a resource
 * identifier; query-bearing resource identifiers are rejected to avoid
 * treating two endpoint meanings as one audience.
 */
export function canonicalizeProtectedResource(
  value: string | URL,
): string | null {
  try {
    const url = new URL(typeof value === "string" ? value.trim() : value.href);
    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      url.username ||
      url.password ||
      url.search ||
      !url.hostname
    ) {
      return null;
    }
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * Require one exact audience. Multi-audience tokens are rejected by default;
 * callers that deliberately accept them must opt in and still provide the
 * exact resource being addressed.
 */
export function tokenAudienceMatchesResource(
  audience: string | readonly string[] | undefined,
  expectedResource: string | URL,
  options: { readonly allowAdditionalAudiences?: boolean } = {},
): boolean {
  const expected = canonicalizeProtectedResource(expectedResource);
  if (!expected || audience === undefined) {
    return false;
  }
  const values = typeof audience === "string" ? [audience] : [...audience];
  if (
    !values.length ||
    (!options.allowAdditionalAudiences && values.length !== 1)
  ) {
    return false;
  }
  const canonical = values.map(canonicalizeProtectedResource);
  return options.allowAdditionalAudiences
    ? canonical.includes(expected)
    : canonical[0] === expected;
}

function parseScopes(value: string | undefined): {
  readonly scopes: readonly NetworkMcpScope[];
  readonly invalid: boolean;
} {
  const names = value?.split(/\s+/u).filter(Boolean) ?? [];
  const parsed: NetworkMcpScope[] = [];
  for (const name of names) {
    const result = scopeSchema.safeParse(name);
    if (!result.success) {
      return { scopes: [], invalid: true };
    }
    parsed.push(result.data);
  }
  return { scopes: [...new Set(parsed)], invalid: false };
}

function fail(
  reason: AccessTokenValidationFailure,
): AccessTokenValidationResult {
  return { valid: false, reason };
}

/**
 * Validate claims after an upstream verifier has checked the token signature,
 * issuer metadata, and key rotation. This function only validates the
 * resource-server boundary and never treats an unverified decoded JWT as auth.
 */
export function validateVerifiedAccessToken(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- Upstream-verified claims are still parsed into this resource server's contract here.
  rawClaims: unknown,
  options: {
    readonly resource: string | URL;
    readonly issuer?: string;
    readonly requiredScopes?: readonly NetworkMcpScope[];
    readonly now?: Date;
    readonly clockSkewSeconds?: number;
    readonly allowAdditionalAudiences?: boolean;
  },
): AccessTokenValidationResult {
  const claims = verifiedAccessTokenClaimsSchema.safeParse(rawClaims);
  if (!claims.success) {
    return fail("malformed_claims");
  }

  const expectedResource = canonicalizeProtectedResource(options.resource);
  if (!expectedResource) {
    return fail("resource_invalid");
  }
  if (
    !tokenAudienceMatchesResource(claims.data.aud, expectedResource, options)
  ) {
    return fail(
      claims.data.aud === undefined ? "audience_missing" : "audience_mismatch",
    );
  }
  if (
    claims.data.resource !== undefined &&
    canonicalizeProtectedResource(claims.data.resource) !== expectedResource
  ) {
    return fail("resource_claim_mismatch");
  }

  const issuer = canonicalizeProtectedResource(claims.data.iss);
  if (!issuer) {
    return fail("issuer_mismatch");
  }
  if (
    options.issuer !== undefined &&
    canonicalizeProtectedResource(options.issuer) !== issuer
  ) {
    return fail("issuer_mismatch");
  }

  const subject = claims.data.sub.trim();
  if (!subject) {
    return fail("subject_missing");
  }
  const clientId = claims.data.client_id.trim();
  if (!clientId) {
    return fail("client_missing");
  }

  const nowSeconds = Math.floor((options.now?.getTime() ?? Date.now()) / 1_000);
  const clockSkew = Math.min(
    Math.max(options.clockSkewSeconds ?? 0, 0),
    MAX_CLOCK_SKEW_SECONDS,
  );
  if (claims.data.exp <= nowSeconds - clockSkew) {
    return fail("expired");
  }
  if (
    claims.data.nbf !== undefined &&
    claims.data.nbf > nowSeconds + clockSkew
  ) {
    return fail("not_yet_valid");
  }

  const parsedScopes = parseScopes(claims.data.scope);
  if (parsedScopes.invalid) {
    return fail("scope_invalid");
  }
  const requiredScopes = options.requiredScopes ?? [];
  if (!requiredScopes.every((scope) => parsedScopes.scopes.includes(scope))) {
    return fail("scope_missing");
  }

  return {
    valid: true,
    token: {
      subject,
      clientId,
      scopes: parsedScopes.scopes,
      resource: expectedResource,
      expiresAt: claims.data.exp * 1_000,
      issuer,
    },
  };
}

/** Extract a single RFC 6750 Bearer token from a request header. */
export function extractBearerToken(
  authorization: string | null | undefined,
): string | null {
  if (!authorization) {
    return null;
  }
  const match = /^Bearer\s+([^\s,]+)$/iu.exec(authorization.trim());
  return match?.[1] ?? null;
}

/**
 * The SDK supplies AuthInfo only after its verifier and middleware have run.
 * Validate its resource and scopes again at the domain boundary so a route
 * cannot accidentally pass AuthInfo issued for a different MCP resource.
 */
export function validateMcpAuthInfo(
  authInfo:
    | {
        readonly subject?: string;
        readonly clientId: string;
        readonly scopes: readonly string[];
        readonly resource?: URL;
        readonly expiresAt?: number;
      }
    | null
    | undefined,
  options: {
    readonly resource: string | URL;
    readonly requiredScopes?: readonly NetworkMcpScope[];
    readonly now?: Date;
  },
): AccessTokenValidationResult {
  if (!authInfo || !authInfo.clientId.trim()) {
    return fail("client_missing");
  }
  if (!authInfo.subject?.trim()) {
    return fail("subject_missing");
  }
  const expectedResource = canonicalizeProtectedResource(options.resource);
  const providedResource = authInfo.resource
    ? canonicalizeProtectedResource(authInfo.resource)
    : null;
  if (
    !expectedResource ||
    !providedResource ||
    providedResource !== expectedResource
  ) {
    return fail(
      providedResource ? "resource_claim_mismatch" : "resource_invalid",
    );
  }
  const scopes = parseScopes(authInfo.scopes.join(" "));
  if (scopes.invalid) {
    return fail("scope_invalid");
  }
  if (
    !(options.requiredScopes ?? []).every((scope) =>
      scopes.scopes.includes(scope),
    )
  ) {
    return fail("scope_missing");
  }
  const now = options.now?.getTime() ?? Date.now();
  if (authInfo.expiresAt !== undefined && authInfo.expiresAt * 1_000 <= now) {
    return fail("expired");
  }
  return {
    valid: true,
    token: {
      subject: authInfo.subject,
      clientId: authInfo.clientId,
      scopes: scopes.scopes,
      resource: expectedResource,
      expiresAt:
        authInfo.expiresAt !== undefined
          ? authInfo.expiresAt * 1_000
          : Number.MAX_SAFE_INTEGER,
      issuer: "unknown",
    },
  };
}

export interface VerifiedTokenProvider {
  /** Implemented by the chosen OAuth/JWT provider; never by this contract package. */
  // oxlint-disable-next-line anti-slop/no-unknown-returns -- Provider output remains untrusted until validateVerifiedAccessToken parses it.
  verify(token: string): Promise<unknown>;
}
