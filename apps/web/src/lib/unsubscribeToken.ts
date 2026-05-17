import crypto from "node:crypto";

const SECRET_KEY =
  process.env["UNSUBSCRIBE_SECRET"] || process.env["SESSION_SECRET"] || "";

/**
 * Generate an HMAC-signed unsubscribe token.
 * Token format: base64(builderId:templateKey:issuedAt:signature)
 * Valid for 1 year.
 */
export function generateUnsubscribeToken(
  builderId: string,
  templateKey: string,
): string {
  const issuedAt = Math.floor(Date.now() / 1000);
  const payload = `${builderId}:${templateKey}:${issuedAt}`;
  const signature = crypto
    .createHmac("sha256", SECRET_KEY)
    .update(payload)
    .digest("hex")
    .slice(0, 16); // Truncate for shorter URLs
  return Buffer.from(`${payload}:${signature}`).toString("base64url");
}

export interface UnsubscribeTokenData {
  builderId: string;
  templateKey: string;
  issuedAt: number;
}

export type VerifyResult =
  | { valid: true; data: UnsubscribeTokenData }
  | { valid: false; error: "invalid_format" | "invalid_signature" | "expired" };

/**
 * Verify and decode an unsubscribe token.
 * Returns the decoded data or an error reason.
 */
export function verifyUnsubscribeToken(token: string): VerifyResult {
  if (!SECRET_KEY) {
    return { valid: false, error: "invalid_signature" };
  }

  let decoded: string;
  try {
    decoded = Buffer.from(token, "base64url").toString("utf8");
  } catch {
    return { valid: false, error: "invalid_format" };
  }

  const parts = decoded.split(":");
  if (parts.length !== 4) {
    return { valid: false, error: "invalid_format" };
  }

  const [builderId, templateKey, issuedAtStr, providedSig] = parts;
  const issuedAt = parseInt(issuedAtStr ?? "", 10);

  if (!builderId || !templateKey || isNaN(issuedAt) || !providedSig) {
    return { valid: false, error: "invalid_format" };
  }

  // Check expiry (1 year = 31536000 seconds)
  const now = Math.floor(Date.now() / 1000);
  if (now - issuedAt > 31536000) {
    return { valid: false, error: "expired" };
  }

  // Verify signature
  const payload = `${builderId}:${templateKey}:${issuedAt}`;
  const expectedSig = crypto
    .createHmac("sha256", SECRET_KEY)
    .update(payload)
    .digest("hex")
    .slice(0, 16);

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, error: "invalid_signature" };
  }

  return {
    valid: true,
    data: { builderId, templateKey, issuedAt },
  };
}

/**
 * Map template key to preference field.
 */
export function templateToPreferenceField(
  templateKey: string,
): { path: string; scope: "email" | "sms" } | null {
  const mapping: Record<string, { path: string; scope: "email" | "sms" }> = {
    global: { path: "all", scope: "email" },
    "digest.weeklyBuilder": { path: "email.weeklyDigest", scope: "email" },
    "digest.weeklyEmployer": { path: "email.weeklyDigest", scope: "email" },
    "digest.weeklyOrganizer": { path: "email.weeklyDigest", scope: "email" },
    "view.notification": { path: "email.viewNotifications", scope: "email" },
    "vouch.thankYou": { path: "email.vouchRequests", scope: "email" },
    "vouch.received": { path: "email.vouchRequests", scope: "email" },
    "coach.draftsPending": { path: "email.coachDrafts", scope: "email" },
    "drift.nudgeBuilder": { path: "sms.driftNudge", scope: "sms" },
    "demoDay.reminder": { path: "sms.demoDayReminder", scope: "sms" },
    "cohortComm.weekKickoff": { path: "email.podActivity", scope: "email" },
    "cohortComm.midWeekCheckin": { path: "email.podActivity", scope: "email" },
    "cohortComm.demoReminder": { path: "email.podActivity", scope: "email" },
    "employment.introSent": { path: "email.alumniNetwork", scope: "email" },
  };
  return mapping[templateKey] ?? null;
}
