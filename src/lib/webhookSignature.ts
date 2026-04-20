import crypto from "node:crypto";

/**
 * Verify an HMAC-SHA256 signature. Timing-safe comparison.
 * Providers differ on the header shape — caller passes the expected algorithm prefix.
 *
 * GitHub: header is `X-Hub-Signature-256: sha256=<hex>`, prefix = `sha256=`.
 * Square: header is `X-Square-HMACSHA256-Signature: <base64>`, prefix = `` (raw b64).
 * Resend: HMAC over body with shared secret, prefix varies.
 */
export function verifyHmacSignature(opts: {
  rawBody: string | Buffer;
  header: string | null;
  secret: string;
  /** 'hex' for GitHub-style, 'base64' for Square-style. */
  encoding: "hex" | "base64";
  /** Strip this prefix from the header before comparing (e.g. 'sha256='). */
  prefix?: string;
}): boolean {
  if (!opts.header || !opts.secret) {
    return false;
  }
  const provided = opts.prefix
    ? opts.header.startsWith(opts.prefix)
      ? opts.header.slice(opts.prefix.length)
      : ""
    : opts.header;
  if (!provided) {
    return false;
  }

  const body =
    typeof opts.rawBody === "string" ? Buffer.from(opts.rawBody) : opts.rawBody;
  const expected = crypto
    .createHmac("sha256", opts.secret)
    .update(body)
    .digest(opts.encoding);

  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

/** Convenience wrapper for GitHub's `X-Hub-Signature-256: sha256=...` format. */
export function verifyGitHubSignature(
  rawBody: string | Buffer,
  header: string | null,
  secret: string,
): boolean {
  return verifyHmacSignature({
    rawBody,
    header,
    secret,
    encoding: "hex",
    prefix: "sha256=",
  });
}
