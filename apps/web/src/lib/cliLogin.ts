const CLI_LOGIN_VALUE = /^[A-Za-z0-9_-]{43}$/;
const CLI_LOGIN_STATE = /^[A-Za-z0-9_-]{16,200}$/;

/** Short enough to limit replay while leaving time for an interactive login. */
export const CLI_AUTHORIZATION_CODE_LIFETIME_MS = 10 * 60 * 1000;

/** RFC 7636 S256 verifier/challenge values are base64url without padding. */
export function isCliCodeChallenge(
  value: string | null | undefined,
): value is string {
  return typeof value === "string" && CLI_LOGIN_VALUE.test(value);
}

export function isCliAuthorizationCode(
  value: string | null | undefined,
): value is string {
  return typeof value === "string" && /^bpc_[A-Za-z0-9_-]{43}$/.test(value);
}

/** CLI-generated state is opaque, bounded, and safe to round-trip in a URL. */
export function isCliLoginState(
  value: string | null | undefined,
): value is string {
  return typeof value === "string" && CLI_LOGIN_STATE.test(value);
}

/**
 * Accept only the loopback callback shape the CLI owns. Requiring an explicit
 * port and exact path prevents a browser URL from widening the redirect
 * surface to arbitrary local services.
 */
export function safeCliCallbackUrl(value: string | null): URL | null {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);
    const isLoopback =
      url.hostname === "127.0.0.1" ||
      url.hostname === "localhost" ||
      url.hostname === "[::1]";

    if (
      url.protocol !== "http:" ||
      !isLoopback ||
      !url.port ||
      url.pathname !== "/callback" ||
      url.search ||
      url.hash ||
      url.username ||
      url.password
    ) {
      return null;
    }

    return url;
  } catch {
    return null;
  }
}
