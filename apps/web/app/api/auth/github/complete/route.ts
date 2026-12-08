import type { NextRequest } from "next/server";

import { GITHUB_HANDOFF_COOKIE, githubHandoffCookieOptions } from "../signIn";

import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";

/**
 * POST /api/auth/github/complete — trade the callback's HTTP-only handoff for
 * the Firebase custom token, once. The token never rides in a URL.
 */
export function POST(request: NextRequest) {
  const customToken = request.cookies.get(GITHUB_HANDOFF_COOKIE)?.value;
  if (!customToken) {
    return jsonResponse(
      { error: "GitHub sign-in handoff is missing or expired" },
      { status: 401, headers: { "Cache-Control": CACHE_CONTROL.noStore } },
    );
  }
  const response = jsonResponse(
    { customToken },
    { headers: { "Cache-Control": CACHE_CONTROL.noStore } },
  );
  response.cookies.set(
    GITHUB_HANDOFF_COOKIE,
    "",
    githubHandoffCookieOptions(0),
  );
  return response;
}
