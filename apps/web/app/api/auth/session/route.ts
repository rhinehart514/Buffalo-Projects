import { sessionCookieResponse } from "@/lib/http/sessionResponse";

/**
 * POST /api/auth/session — Set the buffalo-auth session cookie server-side.
 *
 * Client-side `document.cookie` is unreliable for Next.js Edge Middleware on Vercel:
 * the cookie may not be included in the immediate navigation request that follows.
 * Setting it via `Set-Cookie` header from an API route guarantees the browser
 * stores it before any subsequent request.
 *
 * DELETE /api/auth/session — Clear the session cookie on sign-out.
 */
export function POST() {
  return sessionCookieResponse(true);
}
export function DELETE() {
  return sessionCookieResponse(false);
}
