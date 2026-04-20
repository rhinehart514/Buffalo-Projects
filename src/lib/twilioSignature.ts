import crypto from "node:crypto";

/**
 * Twilio signature verification.
 *
 * Per Twilio's webhook spec:
 * 1. Sort POST params alphabetically by key.
 * 2. Concatenate (url + k1 + v1 + k2 + v2 + ...).
 * 3. HMAC-SHA1 with your auth token, base64 the result.
 * 4. Compare against X-Twilio-Signature header.
 */
export function verifyTwilioSignature(opts: {
  url: string;
  params: Record<string, string>;
  signature: string | null;
  authToken: string;
}): boolean {
  if (!opts.signature || !opts.authToken) {
    return false;
  }
  const keys = Object.keys(opts.params).sort();
  let buf = opts.url;
  for (const key of keys) {
    buf += key + (opts.params[key] ?? "");
  }
  const expected = crypto
    .createHmac("sha1", opts.authToken)
    .update(buf)
    .digest("base64");
  const a = Buffer.from(opts.signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}
