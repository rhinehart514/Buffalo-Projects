/**
 * Temporary access-code gate for the soft launch.
 *
 * Until Monday (2026-06-01, midnight US Eastern) the product-entry surfaces
 * require a shared code. After that instant the gate lifts itself — no deploy,
 * cookie cleanup, or code change needed. To remove early, set the lift date to
 * the past or delete this module + its three call sites.
 *
 * Like the rest of the middleware, this is a UX guard, not a security boundary.
 * Firestore security rules remain the real authorization layer. The cookie
 * stores the code itself so a visitor can't bypass with a guessed flag value,
 * but a determined user could still forge it — that is acceptable for a
 * "keep honest people out until launch" wall.
 */

/** The code visitors type to get in. Overridable via env without a code change. */
export const ACCESS_CODE = (process.env["ACCESS_CODE"] ?? "buffalo2026").trim();

/** Cookie that marks a visitor as unlocked. Value === ACCESS_CODE when valid. */
export const ACCESS_GATE_COOKIE = "bp_gate";

/** Midnight Monday 2026-06-01, US Eastern (EDT, UTC-4). Gate is inert after this. */
export const ACCESS_GATE_LIFTS_AT = new Date("2026-06-01T00:00:00-04:00");

/**
 * Product-entry routes the gate protects. Public proof pages (/b/[handle]),
 * the landing page, marketing, legal, and APIs stay reachable so already-shared
 * links keep working through the weekend.
 */
export const ACCESS_GATE_PREFIXES = [
  "/app",
  "/signin",
  "/signup",
  "/join",
  "/invite",
  "/vouch",
] as const;

/** Path the wall sends locked visitors to (must itself stay un-gated). */
export const ACCESS_GATE_UNLOCK_PATH = "/unlock";

/** True while the gate should still challenge visitors. */
export function isAccessGateActive(now: Date = new Date()): boolean {
  return now.getTime() < ACCESS_GATE_LIFTS_AT.getTime();
}

/** True when `pathname` is one of the gated product-entry routes. */
export function isAccessGatedPath(pathname: string): boolean {
  return ACCESS_GATE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/** Constant-time-ish compare of a submitted/stored code against the real one. */
export function isValidAccessCode(value: string | undefined | null): boolean {
  if (!value) {
    return false;
  }
  return value.trim().toLowerCase() === ACCESS_CODE.toLowerCase();
}
