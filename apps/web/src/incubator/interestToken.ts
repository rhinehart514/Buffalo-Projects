import crypto from "node:crypto";

const TOKEN_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;
const ACTION = "remove";

function secretKey(): string {
  return (
    process.env["COHORT_INTEREST_SECRET"] ||
    process.env["UNSUBSCRIBE_SECRET"] ||
    process.env["SESSION_SECRET"] ||
    ""
  );
}

function signature(payload: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
}

/** Create a PII-free, signed link token for removing one interest record. */
export function generateCohortInterestRemovalToken(interestId: string): string {
  if (!interestId || interestId.includes(":")) {
    throw new Error("A valid cohort interest id is required.");
  }
  const secret = secretKey();
  if (!secret) {
    throw new Error("A cohort interest signing secret is required.");
  }
  const issuedAt = Math.floor(Date.now() / 1000);
  const payload = `${interestId}:${ACTION}:${issuedAt}`;
  return Buffer.from(`${payload}:${signature(payload, secret)}`).toString(
    "base64url",
  );
}

export type CohortInterestTokenResult =
  | { valid: true; interestId: string }
  | {
      valid: false;
      error: "invalid_format" | "invalid_signature" | "expired";
    };

export function verifyCohortInterestRemovalToken(
  token: string,
): CohortInterestTokenResult {
  const secret = secretKey();
  if (!secret) {
    return { valid: false, error: "invalid_signature" };
  }

  let decoded: string;
  try {
    decoded = Buffer.from(token, "base64url").toString("utf8");
  } catch {
    return { valid: false, error: "invalid_format" };
  }

  const [interestId, action, issuedAtRaw, providedSignature, ...extra] =
    decoded.split(":");
  const issuedAt = Number.parseInt(issuedAtRaw ?? "", 10);
  if (
    extra.length > 0 ||
    !interestId ||
    action !== ACTION ||
    !Number.isInteger(issuedAt) ||
    !providedSignature
  ) {
    return { valid: false, error: "invalid_format" };
  }

  const now = Math.floor(Date.now() / 1000);
  if (issuedAt > now + 300 || now - issuedAt > TOKEN_MAX_AGE_SECONDS) {
    return { valid: false, error: "expired" };
  }

  const payload = `${interestId}:${action}:${issuedAt}`;
  const expectedSignature = signature(payload, secret);
  const provided = Buffer.from(providedSignature);
  const expected = Buffer.from(expectedSignature);
  if (
    provided.length !== expected.length ||
    !crypto.timingSafeEqual(provided, expected)
  ) {
    return { valid: false, error: "invalid_signature" };
  }

  return { valid: true, interestId };
}
