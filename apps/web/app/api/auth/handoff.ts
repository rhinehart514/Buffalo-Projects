import type { NextRequest, NextResponse } from "next/server";

import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse, redirectResponse } from "@/lib/http/response";

/*
 * The provider's callback hands the Firebase custom token to the page that
 * finishes signing in through one HTTP-only cookie, traded once. The token
 * never rides in a URL, where history, referrers and logs would keep it.
 */

const HANDOFF_LABELS = {
  claude: "Claude",
  github: "GitHub",
  linkedin: "LinkedIn",
} as const;

export type HandoffProvider = keyof typeof HANDOFF_LABELS;

export function handoffCookie(provider: HandoffProvider) {
  return `${provider}_firebase_handoff`;
}

export function handoffCookieOptions(
  provider: HandoffProvider,
  maxAge: number,
) {
  return {
    httpOnly: true,
    maxAge,
    path: `/api/auth/${provider}/complete`,
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
  };
}

/** Send the person to the page that finishes signing in, the token in its cookie. */
export function handOffToken(
  provider: HandoffProvider,
  completion: URL,
  customToken: string,
): NextResponse {
  const response = redirectResponse(completion);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(
    handoffCookie(provider),
    customToken,
    handoffCookieOptions(provider, 60),
  );
  return response;
}

/** POST /api/auth/<provider>/complete: trade the cookie for the token, once. */
export function handoffCompleteRoute(provider: HandoffProvider) {
  return function POST(request: NextRequest): NextResponse {
    const customToken = request.cookies.get(handoffCookie(provider))?.value;
    const headers = { "Cache-Control": CACHE_CONTROL.noStore };
    if (!customToken) {
      return jsonResponse(
        {
          error: `${HANDOFF_LABELS[provider]} sign-in handoff is missing or expired`,
        },
        { status: 401, headers },
      );
    }
    const response = jsonResponse({ customToken }, { headers });
    response.cookies.set(
      handoffCookie(provider),
      "",
      handoffCookieOptions(provider, 0),
    );
    return response;
  };
}
