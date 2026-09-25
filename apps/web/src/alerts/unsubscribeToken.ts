import crypto from "node:crypto";

/**
 * One-click unsubscribe links for alert email. The token names the account
 * and never expires, so an old digest can always turn alerts off. It carries
 * no email address.
 */
const PURPOSE = "alerts-unsubscribe";

function secret(): string {
  const value = process.env["UNSUBSCRIBE_SECRET"]?.trim();
  if (!value) {
    throw new Error("UNSUBSCRIBE_SECRET is required to sign alert links.");
  }
  return value;
}

function sign(uid: string, key: string): string {
  return crypto
    .createHmac("sha256", key)
    .update(`${PURPOSE}:${uid}`)
    .digest("base64url");
}

export function createUnsubscribeToken(uid: string): string {
  if (!/^[A-Za-z0-9_-]{1,128}$/u.test(uid)) {
    throw new Error("A valid account id is required.");
  }
  return `${uid}.${sign(uid, secret())}`;
}

/** The account id, or null for a malformed or forged token. */
export function verifyUnsubscribeToken(token: string): string | null {
  const key = process.env["UNSUBSCRIBE_SECRET"]?.trim();
  const [uid, provided, ...extra] = token.split(".");
  if (!key || !uid || !provided || extra.length) {
    return null;
  }
  const expected = Buffer.from(sign(uid, key));
  const actual = Buffer.from(provided);
  return expected.length === actual.length &&
    crypto.timingSafeEqual(expected, actual)
    ? uid
    : null;
}
