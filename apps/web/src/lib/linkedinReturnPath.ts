import { authReturnPath } from "./authReturnPath";

export const LINKEDIN_RETURN_COOKIE = "linkedin_oauth_return";

export function linkedinReturnCookieOptions(maxAge: number) {
  return {
    path: "/api/auth/linkedin",
    maxAge,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
  };
}

/** A return destination belongs only to the OAuth attempt that stored it. */
export function linkedinReturnPath(
  cookie: string | undefined,
  state: string,
): string | null {
  const prefix = `${state}:`;
  return cookie?.startsWith(prefix)
    ? authReturnPath(cookie.slice(prefix.length))
    : null;
}
