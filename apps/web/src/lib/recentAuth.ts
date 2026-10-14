/** Sensitive account actions require a sign-in within this window. */
export const RECENT_AUTH_MAX_AGE_SECONDS = 5 * 60;

/** Stable code clients use to prompt for a fresh sign-in. */
export const RECENT_AUTH_REQUIRED_CODE = "RECENT_AUTH_REQUIRED" as const;

/**
 * True when the ID token's `auth_time` is within the recent-auth window.
 * A missing or non-numeric auth time is treated as stale.
 */
export function hasRecentAuth(
  subject: { readonly authTime?: number | undefined },
  nowMs: number = Date.now(),
  maxAgeSeconds: number = RECENT_AUTH_MAX_AGE_SECONDS,
): boolean {
  const authTime = subject.authTime;
  if (typeof authTime !== "number" || !Number.isFinite(authTime)) {
    return false;
  }
  const nowSec = Math.floor(nowMs / 1000);
  return nowSec - authTime <= maxAgeSeconds;
}
