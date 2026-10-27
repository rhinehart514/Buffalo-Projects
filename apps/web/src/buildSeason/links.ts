import crypto from "node:crypto";

/**
 * Signed unsubscribe links for the Build Season list, keyed by
 * UNSUBSCRIBE_SECRET with their own purposes, so an alert link can never
 * stand in for one of these. Neither the key nor the token carries the
 * address: one person's records share an opaque `emailKey`.
 *
 *   unsubscribe   `<emailKey>.<sig>`   never expires
 */
const EMAIL_KEY_PURPOSE = "build-season-email-key";
const UNSUBSCRIBE_PURPOSE = "build-season-unsubscribe";
const KEY = /^bs_[a-f0-9]{40}$/u;

function configuredSecret(): string | null {
  return process.env["UNSUBSCRIBE_SECRET"]?.trim() || null;
}

function hmac(purpose: string, payload: string, key: string): string {
  return crypto
    .createHmac("sha256", key)
    .update(`${purpose}:${payload}`)
    .digest("base64url");
}

/** Whether links can be signed; without the secret no email goes out. */
export function canSignBuildSeasonLinks(): boolean {
  return configuredSecret() !== null;
}

/** The opaque key every record for one address shares, or null unsigned. */
export function buildSeasonEmailKey(email: string): string | null {
  const key = configuredSecret();
  if (!key) {
    return null;
  }
  const digest = crypto
    .createHmac("sha256", key)
    .update(`${EMAIL_KEY_PURPOSE}:${email.trim().toLowerCase()}`)
    .digest("hex");
  return `bs_${digest.slice(0, 40)}`;
}

export function createBuildSeasonUnsubscribeToken(emailKey: string): string {
  const key = configuredSecret();
  if (!key || !KEY.test(emailKey)) {
    throw new Error("A signing secret and a valid email key are required.");
  }
  return `${emailKey}.${hmac(UNSUBSCRIBE_PURPOSE, emailKey, key)}`;
}

/** The email key, or null for a malformed or forged token. */
export function verifyBuildSeasonUnsubscribeToken(
  token: string,
): string | null {
  const key = configuredSecret();
  const [emailKey, provided, ...extra] = token.split(".");
  if (!key || !emailKey || !provided || extra.length || !KEY.test(emailKey)) {
    return null;
  }
  const expected = Buffer.from(hmac(UNSUBSCRIBE_PURPOSE, emailKey, key));
  const given = Buffer.from(provided);
  return expected.length === given.length &&
    crypto.timingSafeEqual(expected, given)
    ? emailKey
    : null;
}
