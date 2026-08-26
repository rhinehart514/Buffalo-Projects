import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import {
  LINKEDIN_HANDOFF_COOKIE,
  linkedinHandoffCookieOptions,
} from "@/lib/linkedinHandoff";

/**
 * Exchange the callback's HTTP-only handoff for a Firebase custom token.
 * Keeping the token out of the redirect URL prevents it from entering browser
 * history, referrer headers, analytics, and routine request logs.
 */
export function POST(request: NextRequest) {
  const customToken = request.cookies.get(LINKEDIN_HANDOFF_COOKIE)?.value;
  if (!customToken) {
    return NextResponse.json(
      { error: "LinkedIn sign-in handoff is missing or expired" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const response = NextResponse.json(
    { customToken },
    { headers: { "Cache-Control": "no-store" } },
  );
  response.cookies.set(
    LINKEDIN_HANDOFF_COOKIE,
    "",
    linkedinHandoffCookieOptions(0),
  );
  return response;
}
