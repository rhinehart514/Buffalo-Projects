/**
 * Shared handle validation utilities.
 * Used by both signup and join flows.
 */

export const HANDLE_REGEX = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;

export const RESERVED_HANDLES = new Set([
  "admin",
  "api",
  "about",
  "auth",
  "apply",
  "builder",
  "builders",
  "buffalo",
  "cohort",
  "cohorts",
  "dashboard",
  "demo",
  "docs",
  "employer",
  "employers",
  "help",
  "home",
  "join",
  "login",
  "logout",
  "me",
  "new",
  "onboarding",
  "opportunities",
  "partner",
  "partners",
  "pod",
  "pods",
  "privacy",
  "profile",
  "projects",
  "resources",
  "settings",
  "signup",
  "sponsor",
  "sponsors",
  "support",
  "terms",
  "university",
  "user",
  "users",
  "vouch",
  "www",
]);

/**
 * Sanitize raw keystrokes into a partial handle as the user types.
 * Lenient (keeps a trailing hyphen) — full validity is enforced by
 * {@link validateHandle}. Shared by the handle input and the join claimer.
 */
export function sanitizeHandle(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 30);
}

/** Derive a URL-safe handle suggestion from a display name. */
export function suggestHandle(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 30);
}

/** Validate a handle string. Returns an error message or null if valid. */
export function validateHandle(handle: string): string | null {
  if (handle.length < 3) {
    return "Must be at least 3 characters";
  }
  if (handle.length > 30) {
    return "Must be 30 characters or fewer";
  }
  if (!HANDLE_REGEX.test(handle)) {
    return "Lowercase letters, numbers, and hyphens only";
  }
  if (RESERVED_HANDLES.has(handle)) {
    return "This handle is reserved";
  }
  return null;
}
