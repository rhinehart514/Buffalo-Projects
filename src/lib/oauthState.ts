import crypto from "node:crypto";

/**
 * Stateless, signed OAuth state token. Prevents CSRF on callbacks without
 * needing a session store — the server validates the HMAC and decodes.
 *
 * Format: `${base64url(payload)}.${hex(hmac)}` where payload is
 * `${uid}:${provider}:${nonce}:${issuedAtSec}`.
 */

function getSecret(): string {
  return (
    process.env["OAUTH_STATE_SECRET"] ||
    process.env["SESSION_SECRET"] ||
    process.env["OAUTH_ENCRYPTION_KEY"] ||
    ""
  );
}

function b64url(buf: Buffer): string {
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function b64urlDecode(str: string): Buffer {
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  return Buffer.from(str.replace(/-/g, "+").replace(/_/g, "/") + pad, "base64");
}

export function issueOAuthState(uid: string, provider: string): string {
  const secret = getSecret();
  if (!secret) {
    throw new Error("OAUTH_STATE_SECRET not configured");
  }
  const nonce = crypto.randomBytes(8).toString("hex");
  const issuedAt = Math.floor(Date.now() / 1000);
  const payload = `${uid}:${provider}:${nonce}:${issuedAt}`;
  const encoded = b64url(Buffer.from(payload));
  const mac = crypto.createHmac("sha256", secret).update(encoded).digest("hex");
  return `${encoded}.${mac}`;
}

export function verifyOAuthState(
  state: string,
  provider: string,
  maxAgeSeconds = 600,
): { uid: string } | null {
  const secret = getSecret();
  if (!secret || !state) {
    return null;
  }
  const [encoded, mac] = state.split(".");
  if (!encoded || !mac) {
    return null;
  }
  const expected = crypto
    .createHmac("sha256", secret)
    .update(encoded)
    .digest("hex");
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  const payload = b64urlDecode(encoded).toString("utf8");
  const parts = payload.split(":");
  if (parts.length !== 4) {
    return null;
  }
  const [uid, storedProvider, , issuedAtStr] = parts;
  if (storedProvider !== provider) {
    return null;
  }
  const issuedAt = Number(issuedAtStr);
  if (!Number.isFinite(issuedAt)) {
    return null;
  }
  const ageSec = Math.floor(Date.now() / 1000) - issuedAt;
  if (ageSec > maxAgeSeconds) {
    return null;
  }
  return { uid: uid as string };
}
