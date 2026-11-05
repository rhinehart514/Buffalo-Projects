// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OAUTH STATE — signed + session-bound CSRF state for OAuth round-trips.
//
// The `state` parameter on an OAuth authorize/callback round-trip is the only
// thing that ties the callback back to the user who started it. The legacy
// GitHub connection once put a plain `base64url(JSON{uid,ts})` in `state` and the
// callback trusted `decoded.uid` verbatim — anyone could forge a state for any
// uid and link their OAuth identity (or token) onto another account.
//
// This helper closes that with two independent checks:
//   1. HMAC signature (keyed by OAUTH_STATE_SECRET) — the payload, including
//      `uid`, cannot be forged or tampered with off-server.
//   2. A random `nonce` echoed in an httpOnly cookie — the callback only
//      proceeds if the signed nonce matches the cookie set when the flow began,
//      so a state minted in one browser can't be replayed against another
//      (CSRF / login-fixation binding). Mirrors the LinkedIn callback's cookie
//      check, but adds the signature so `uid` itself is trustworthy.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { createHmac, randomBytes, timingSafeEqual } from "crypto";

/** OAuth round-trips must complete within this window. */
export const OAUTH_STATE_MAX_AGE_MS = 10 * 60 * 1000; // 10 minutes

/** Cookie name carrying the nonce for each provider's in-flight OAuth state. */
export const OAUTH_STATE_COOKIE = {
  github: "github_oauth_state",
  linear: "linear_oauth_state",
} as const;

interface OAuthStatePayload {
  uid: string;
  returnTo?: string;
  nonce: string;
  ts: number;
}

export interface SignedOAuthState {
  /** Opaque value to pass as the OAuth `state` query parameter. */
  state: string;
  /** Random nonce to store in an httpOnly cookie and re-check at the callback. */
  nonce: string;
}

export interface VerifiedOAuthState {
  uid: string;
  returnTo?: string;
}

const MAX_RETURN_PATH_DECODING_PASSES = 4;

function hasValidOAuthReturnPath(value: unknown): value is string | undefined {
  return value === undefined || typeof value === "string";
}

function hasUnsafeReturnPathCharacters(value: string): boolean {
  for (const character of value) {
    const codePoint = character.codePointAt(0);
    if (
      character === "\\" ||
      (codePoint !== undefined &&
        ((codePoint >= 0 && codePoint <= 0x1f) ||
          (codePoint >= 0x7f && codePoint <= 0x9f) ||
          codePoint === 0x2028 ||
          codePoint === 0x2029))
    ) {
      return true;
    }
  }
  return false;
}

function getSiteOrigin(siteUrl?: string): string | null {
  const configuredSiteUrl = siteUrl ?? process.env["NEXT_PUBLIC_SITE_URL"];
  const fallbackSiteUrl = configuredSiteUrl || "http://localhost:3000";

  try {
    const parsed = new URL(fallbackSiteUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Keep OAuth callback destinations as same-origin relative paths.
 *
 * URL parsing treats backslashes as authority separators in special URLs, and
 * browsers may decode an encoded separator before navigation. Validate every
 * progressively decoded representation before signing or consuming state.
 */
export function sanitizeOAuthReturnPath(
  value: string | null | undefined,
  siteUrl?: string,
): string | undefined {
  if (!value || !value.startsWith("/")) {
    return undefined;
  }

  const siteOrigin = getSiteOrigin(siteUrl);
  if (!siteOrigin) {
    return undefined;
  }

  let candidate = value;
  for (let pass = 0; pass <= MAX_RETURN_PATH_DECODING_PASSES; pass += 1) {
    if (
      hasUnsafeReturnPathCharacters(candidate) ||
      !candidate.startsWith("/") ||
      candidate.startsWith("//")
    ) {
      return undefined;
    }

    let resolved: URL;
    try {
      resolved = new URL(candidate, `${siteOrigin}/`);
    } catch {
      return undefined;
    }
    if (resolved.origin !== siteOrigin) {
      return undefined;
    }

    let decoded: string;
    try {
      decoded = decodeURIComponent(candidate);
    } catch {
      // A malformed escape cannot be trusted as a callback destination.
      return undefined;
    }
    if (decoded === candidate) {
      return value;
    }
    candidate = decoded;
  }

  // Reject paths that remain encoded after the bounded validation passes.
  return undefined;
}

function getSecret(): string {
  const secret = process.env["OAUTH_STATE_SECRET"];
  if (!secret) {
    // verify-env.mjs requires this in every real environment; if it's missing
    // we fail closed rather than silently downgrading to unsigned state.
    throw new Error("OAUTH_STATE_SECRET is not set");
  }
  return secret;
}

function sign(payloadB64: string): string {
  return createHmac("sha256", getSecret())
    .update(payloadB64)
    .digest("base64url");
}

/** Constant-time string compare that never throws on length mismatch. */
function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

/**
 * Build a signed, nonce-bound `state` for an OAuth authorize redirect.
 * Store the returned `nonce` in an httpOnly cookie on the same response.
 */
export function signOAuthState(input: {
  uid: string;
  returnTo?: string;
}): SignedOAuthState {
  const nonce = randomBytes(16).toString("base64url");
  const returnTo = sanitizeOAuthReturnPath(input.returnTo);
  const payload: OAuthStatePayload = {
    uid: input.uid,
    nonce,
    ts: Date.now(),
  };
  if (returnTo) {
    payload.returnTo = returnTo;
  }
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return { state: `${payloadB64}.${sign(payloadB64)}`, nonce };
}

/**
 * Verify a callback's `state` against its signature and the cookie nonce.
 * Returns the trusted payload, or `null` if anything fails (forged signature,
 * missing/mismatched nonce, malformed payload, or expiry). Callers must treat
 * `null` as "reject the callback".
 */
export function verifyOAuthState(
  state: string | null | undefined,
  cookieNonce: string | null | undefined,
  maxAgeMs: number = OAUTH_STATE_MAX_AGE_MS,
): VerifiedOAuthState | null {
  if (!state || !cookieNonce || !process.env["OAUTH_STATE_SECRET"]) {
    return null;
  }

  const dot = state.lastIndexOf(".");
  if (dot <= 0 || dot === state.length - 1) {
    return null;
  }
  const payloadB64 = state.slice(0, dot);
  const providedSig = state.slice(dot + 1);
  if (!safeEqual(providedSig, sign(payloadB64))) {
    return null;
  }

  let payload: OAuthStatePayload;
  try {
    payload = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8"),
    ) as OAuthStatePayload;
  } catch {
    return null;
  }

  if (
    !payload ||
    typeof payload.uid !== "string" ||
    typeof payload.nonce !== "string" ||
    typeof payload.ts !== "number"
  ) {
    return null;
  }

  // CSRF / fixation binding: the signed nonce must match the cookie.
  if (!safeEqual(payload.nonce, cookieNonce)) {
    return null;
  }

  if (Date.now() - payload.ts > maxAgeMs) {
    return null;
  }

  if (!hasValidOAuthReturnPath(payload.returnTo)) {
    return null;
  }

  const returnTo = sanitizeOAuthReturnPath(payload.returnTo);
  if (payload.returnTo && !returnTo) {
    return null;
  }

  const verified: VerifiedOAuthState = { uid: payload.uid };
  if (returnTo) {
    verified.returnTo = returnTo;
  }
  return verified;
}
