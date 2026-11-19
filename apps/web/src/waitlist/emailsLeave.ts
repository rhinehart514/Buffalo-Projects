import "server-only";

import crypto from "node:crypto";

import type { WaitlistEntry } from "./contracts";
import { statusOf } from "./rules";

/**
 * The leave link in the waitlist confirmation email: `/beta/leave/<token>`,
 * opened with no sign-in. Keyed by UNSUBSCRIBE_SECRET with its own purpose,
 * like the alert and Build Season links (alerts/unsubscribeToken.ts), so no
 * other signed link can stand in for it, nor it for them.
 *
 *   leave   `<entryId>.<sig>`   never expires
 *
 * The entry id is sha256("waitlist:" + email), so the token never carries
 * the address. Without a valid signature nothing is read, so the page cannot
 * tell anyone whether an address is in the line.
 */
const PURPOSE = "waitlist-leave";
const ENTRY_ID = /^[a-f0-9]{64}$/u;

function configuredSecret(): string | null {
  return process.env["UNSUBSCRIBE_SECRET"]?.trim() || null;
}

function hmac(purpose: string, payload: string, key: string): string {
  return crypto
    .createHmac("sha256", key)
    .update(`${purpose}:${payload}`)
    .digest("base64url");
}

/** Throws without UNSUBSCRIBE_SECRET or for an id that is not an entry id. */
export function createWaitlistLeaveToken(entryId: string): string {
  const key = configuredSecret();
  if (!key || !ENTRY_ID.test(entryId)) {
    throw new Error("A signing secret and a waitlist entry id are required.");
  }
  return `${entryId}.${hmac(PURPOSE, entryId, key)}`;
}

/** The entry id, or null for a malformed, forged or other-purpose token. */
export function verifyWaitlistLeaveToken(token: string): string | null {
  const key = configuredSecret();
  const [entryId, provided, ...extra] = token.split(".");
  if (
    !key ||
    !entryId ||
    !provided ||
    extra.length ||
    !ENTRY_ID.test(entryId)
  ) {
    return null;
  }
  const expected = Buffer.from(hmac(PURPOSE, entryId, key));
  const given = Buffer.from(provided);
  return expected.length === given.length &&
    crypto.timingSafeEqual(expected, given)
    ? entryId
    : null;
}

/** The page the leave link opens. */
export function waitlistLeavePath(token: string): string {
  return `/beta/leave/${encodeURIComponent(token)}`;
}

/**
 * Enough of an address for its owner to know it, and little for anyone else:
 * the first letter of the name, then the domain. `m***@example.com`.
 */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1) {
    return "***";
  }
  return `${email.slice(0, 1)}***${email.slice(at)}`;
}

/** What the leave page shows. Only `invalid` is possible without a good token. */
export type LeaveView =
  | { readonly kind: "invalid" }
  | { readonly kind: "waiting"; readonly email: string }
  | { readonly kind: "admitted"; readonly email: string }
  | { readonly kind: "gone"; readonly email: string | null };

export interface LeaveViewDependencies {
  readonly read: (entryId: string) => Promise<WaitlistEntry | null>;
}

/** Resolve a leave link. A bad token never reaches the store. */
export async function openWaitlistLeave(
  token: string,
  { read }: LeaveViewDependencies,
): Promise<LeaveView> {
  const entryId = verifyWaitlistLeaveToken(token);
  if (!entryId) {
    return { kind: "invalid" };
  }
  const entry = await read(entryId);
  if (!entry) {
    return { kind: "gone", email: null };
  }
  const email = maskEmail(entry.email);
  const status = statusOf(entry);
  if (status === "admitted") {
    return { kind: "admitted", email };
  }
  return status === "waiting"
    ? { kind: "waiting", email }
    : { kind: "gone", email };
}
