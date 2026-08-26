export const LINKEDIN_HANDOFF_COOKIE = "linkedin_firebase_handoff";

export const LINKEDIN_HANDOFF_COOKIE_PATH = "/api/auth/linkedin/complete";

export function linkedinHandoffCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    maxAge,
    path: LINKEDIN_HANDOFF_COOKIE_PATH,
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
  };
}
