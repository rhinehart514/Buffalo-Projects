const RETURN_ORIGIN = "https://buffaloprojects.invalid";
const AUTH_PATHS = new Set([
  "/signin",
  "/signup",
  "/join",
  "/beta",
  "/linkedin-complete",
  "/github-complete",
  "/claude-complete",
]);

/** Preserve local work destinations without returning into an auth loop. */
export function authReturnPath(
  value: string | null | undefined,
): string | null {
  if (!value) {
    return null;
  }

  let candidate = value;
  for (let pass = 0; pass < 6; pass += 1) {
    if (
      !candidate.startsWith("/") ||
      candidate.startsWith("//") ||
      candidate.includes("\\") ||
      [...candidate].some((character) => character.charCodeAt(0) < 32)
    ) {
      return null;
    }

    try {
      const destination = new URL(candidate, RETURN_ORIGIN);
      if (
        destination.origin !== RETURN_ORIGIN ||
        AUTH_PATHS.has(destination.pathname.replace(/\/+$/u, ""))
      ) {
        return null;
      }

      const decoded = decodeURIComponent(candidate);
      if (decoded === candidate) {
        return value;
      }
      candidate = decoded;
    } catch {
      return null;
    }
  }

  return null;
}
