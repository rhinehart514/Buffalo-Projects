import type { NextRequest } from "next/server";

import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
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
    return jsonResponse(
      { error: "LinkedIn sign-in handoff is missing or expired" },
      { status: 401, headers: { "Cache-Control": CACHE_CONTROL.noStore } },
    );
  }

  const response = jsonResponse(
    { customToken },
    { headers: { "Cache-Control": CACHE_CONTROL.noStore } },
  );
  response.cookies.set(
    LINKEDIN_HANDOFF_COOKIE,
    "",
    linkedinHandoffCookieOptions(0),
  );
  return response;
}
