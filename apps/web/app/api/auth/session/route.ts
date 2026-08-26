import { NextResponse } from "next/server";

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
  const response = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  response.cookies.set("buffalo-auth", "1", {
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
  });
  return response;
}

export function DELETE() {
  const response = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  response.cookies.set("buffalo-auth", "", {
    path: "/",
    maxAge: 0,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
  });
  return response;
}
