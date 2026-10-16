import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Resend signs webhooks with Svix: HMAC-SHA256 over
 * `${svix-id}.${svix-timestamp}.${raw body}`, keyed by the base64 part of a
 * `whsec_` secret, sent as space-separated `v1,<base64>` signatures.
 * Implemented here so the webhook needs no new dependency.
 */

/** Signed messages older or newer than this are replays or clock faults. */
export const SIGNATURE_TOLERANCE_SECONDS = 5 * 60;

export interface SignatureHeaders {
  readonly id: string | null;
  readonly timestamp: string | null;
  readonly signature: string | null;
}

export type SignatureCheck =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly reason:
        | "missing-headers"
        | "bad-secret"
        | "stale-timestamp"
        | "mismatch";
    };

export function signatureHeaders(headers: Headers): SignatureHeaders {
  return {
    id: headers.get("svix-id"),
    timestamp: headers.get("svix-timestamp"),
    signature: headers.get("svix-signature"),
  };
}

function secretKey(secret: string): Buffer | null {
  const encoded = secret.startsWith("whsec_") ? secret.slice(6) : secret;
  const key = Buffer.from(encoded, "base64");
  return key.length > 0 ? key : null;
}

export function signPayload(
  secret: string,
  id: string,
  timestamp: string,
  body: string,
): string {
  const key = secretKey(secret) ?? Buffer.alloc(0);
  return createHmac("sha256", key)
    .update(`${id}.${timestamp}.${body}`)
    .digest("base64");
}

export function verifySignature(
  secret: string,
  headers: SignatureHeaders,
  body: string,
  now: Date,
): SignatureCheck {
  const { id, timestamp, signature } = headers;
  if (!id || !timestamp || !signature) {
    return { ok: false, reason: "missing-headers" };
  }
  if (!secretKey(secret)) {
    return { ok: false, reason: "bad-secret" };
  }
  const sentAt = Number(timestamp);
  if (
    !/^\d+$/.test(timestamp) ||
    Math.abs(now.getTime() / 1000 - sentAt) > SIGNATURE_TOLERANCE_SECONDS
  ) {
    return { ok: false, reason: "stale-timestamp" };
  }
  const expected = Buffer.from(signPayload(secret, id, timestamp, body));
  const matched = signature.split(" ").some((entry) => {
    const [version, value] = entry.split(",", 2);
    if (version !== "v1" || !value) {
      return false;
    }
    const supplied = Buffer.from(value);
    return (
      supplied.length === expected.length && timingSafeEqual(supplied, expected)
    );
  });
  return matched ? { ok: true } : { ok: false, reason: "mismatch" };
}
