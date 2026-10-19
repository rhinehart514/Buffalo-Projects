import crypto from "node:crypto";

/**
 * Signed links in alert email, all keyed by UNSUBSCRIBE_SECRET with a
 * distinct purpose each, so one kind of link can never stand in for another.
 *
 *   builder unsubscribe   `<uid>.<sig>`                  never expires
 *   email subscriber      `<subscriberId>.<sig>`         never expires; unsubscribe and manage
 *   email confirmation    `<subscriberId>.<searchId>.<issuedAt>.<sig>`   expires
 *
 * No token carries an email address.
 */
const PURPOSE = "alerts-unsubscribe";
const EMAIL_SUBSCRIBER_PURPOSE = "alerts-email-subscriber";
const CONFIRM_PURPOSE = "alerts-email-confirm";
const SUBSCRIBER_ID_PURPOSE = "alerts-email-subscriber-id";

/** A confirmation link works for a week; after that the visitor asks again. */
export const CONFIRM_TOKEN_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

const ID = /^[A-Za-z0-9_-]{1,128}$/u;

function configuredSecret(): string | null {
  return process.env["UNSUBSCRIBE_SECRET"]?.trim() || null;
}

function secret(): string {
  const value = configuredSecret();
  if (!value) {
    throw new Error("UNSUBSCRIBE_SECRET is required to sign alert links.");
  }
  return value;
}

/** Whether alert links can be signed at all. */
export function canSignAlertLinks(): boolean {
  return configuredSecret() !== null;
}

function hmac(purpose: string, payload: string, key: string): string {
  return crypto
    .createHmac("sha256", key)
    .update(`${purpose}:${payload}`)
    .digest("base64url");
}

function matches(expected: string, provided: string): boolean {
  const left = Buffer.from(expected);
  const right = Buffer.from(provided);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export function createUnsubscribeToken(uid: string): string {
  if (!ID.test(uid)) {
    throw new Error("A valid account id is required.");
  }
  return `${uid}.${hmac(PURPOSE, uid, secret())}`;
}

/** The account id, or null for a malformed or forged token. */
export function verifyUnsubscribeToken(token: string): string | null {
  const key = configuredSecret();
  const [uid, provided, ...extra] = token.split(".");
  if (!key || !uid || !provided || extra.length) {
    return null;
  }
  return matches(hmac(PURPOSE, uid, key), provided) ? uid : null;
}

/**
 * The opaque document id for an email-only subscriber. Deterministic, so one
 * address has one record, and the address never appears in a document path.
 */
export function emailSubscriberId(email: string): string {
  const digest = crypto
    .createHmac("sha256", secret())
    .update(`${SUBSCRIBER_ID_PURPOSE}:${email.trim().toLowerCase()}`)
    .digest("hex");
  return `es_${digest.slice(0, 40)}`;
}

/** Unsubscribe and manage link for an email-only subscriber. */
export function createEmailSubscriberToken(subscriberId: string): string {
  if (!ID.test(subscriberId)) {
    throw new Error("A valid subscriber id is required.");
  }
  return `${subscriberId}.${hmac(EMAIL_SUBSCRIBER_PURPOSE, subscriberId, secret())}`;
}

export function verifyEmailSubscriberToken(token: string): string | null {
  const key = configuredSecret();
  const [id, provided, ...extra] = token.split(".");
  if (!key || !id || !provided || extra.length) {
    return null;
  }
  return matches(hmac(EMAIL_SUBSCRIBER_PURPOSE, id, key), provided) ? id : null;
}

/** Who an unsubscribe link speaks for: a Builder account or an address. */
export type AlertsUnsubscribeSubject =
  | { kind: "builder"; uid: string }
  | { kind: "email"; subscriberId: string };

export function verifyAlertsUnsubscribeToken(
  token: string,
): AlertsUnsubscribeSubject | null {
  const uid = verifyUnsubscribeToken(token);
  if (uid) {
    return { kind: "builder", uid };
  }
  const subscriberId = verifyEmailSubscriberToken(token);
  return subscriberId ? { kind: "email", subscriberId } : null;
}

export function createConfirmToken(
  subscriberId: string,
  searchId: string,
  issuedAtMs = Date.now(),
): string {
  if (!ID.test(subscriberId) || !ID.test(searchId)) {
    throw new Error("A valid subscriber and search id are required.");
  }
  const payload = `${subscriberId}.${searchId}.${Math.floor(issuedAtMs / 1000)}`;
  return `${payload}.${hmac(CONFIRM_PURPOSE, payload, secret())}`;
}

export type ConfirmTokenResult =
  | { valid: true; subscriberId: string; searchId: string; issuedAtMs: number }
  | { valid: false; reason: "invalid" | "expired" };

export function verifyConfirmToken(
  token: string,
  nowMs = Date.now(),
): ConfirmTokenResult {
  const key = configuredSecret();
  const [subscriberId, searchId, issuedRaw, provided, ...extra] =
    token.split(".");
  const issuedAt = Number(issuedRaw);
  if (
    !key ||
    !subscriberId ||
    !searchId ||
    !provided ||
    extra.length ||
    !Number.isInteger(issuedAt) ||
    !ID.test(subscriberId) ||
    !ID.test(searchId)
  ) {
    return { valid: false, reason: "invalid" };
  }
  const payload = `${subscriberId}.${searchId}.${issuedAt}`;
  if (!matches(hmac(CONFIRM_PURPOSE, payload, key), provided)) {
    return { valid: false, reason: "invalid" };
  }
  const now = Math.floor(nowMs / 1000);
  if (issuedAt > now + 300 || now - issuedAt > CONFIRM_TOKEN_MAX_AGE_SECONDS) {
    return { valid: false, reason: "expired" };
  }
  return { valid: true, subscriberId, searchId, issuedAtMs: issuedAt * 1000 };
}
