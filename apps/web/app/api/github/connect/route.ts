import { NextResponse } from "next/server";

import { verifyBuilderSubject } from "@/lib/networkAuth";
import {
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_MAX_AGE_MS,
  sanitizeOAuthReturnPath,
  signOAuthState,
} from "@/lib/oauthState";

/**
 * GET /api/github/connect
 * Initiates GitHub OAuth flow. Redirects the user to GitHub's authorization page.
 */
export async function GET(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const clientId = process.env["GITHUB_CLIENT_ID"];
  if (!clientId || !process.env["OAUTH_STATE_SECRET"]) {
    return NextResponse.json(
      { error: "GitHub OAuth not configured" },
      { status: 503 },
    );
  }

  const redirectUri =
    process.env["GITHUB_REDIRECT_URI"] ||
    `${process.env["NEXT_PUBLIC_SITE_URL"] || "http://localhost:3000"}/api/github/callback`;

  // Where to land after the OAuth round-trip. Only same-origin relative paths
  // are allowed — never an absolute URL or protocol-relative `//host` — so the
  // callback can't be turned into an open redirect.
  const requestedReturn = new URL(request.url).searchParams.get("returnTo");
  const returnTo = sanitizeOAuthReturnPath(requestedReturn);
  if (requestedReturn && !returnTo) {
    return NextResponse.json({ error: "Invalid return path" }, { status: 400 });
  }

  // Signed + nonce-bound state; the nonce is mirrored into an httpOnly cookie
  // and re-checked at the callback so the callback can trust the embedded uid.
  const { state, nonce } = signOAuthState({
    uid: decoded.uid,
    ...(returnTo ? { returnTo } : {}),
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    // Repository summaries come from GitHub's public user endpoint. The OAuth
    // token only needs profile read authority and never receives private-repo
    // access.
    scope: "read:user",
    state,
  });

  const githubUrl = `https://github.com/login/oauth/authorize?${params.toString()}`;

  const setStateCookie = (response: NextResponse): NextResponse => {
    response.cookies.set(OAUTH_STATE_COOKIE.github, nonce, {
      path: "/",
      maxAge: OAUTH_STATE_MAX_AGE_MS / 1000,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
    });
    return response;
  };

  // If called via fetch (AJAX), return URL as JSON so client can navigate
  const accept = request.headers.get("Accept") ?? "";
  if (
    accept.includes("application/json") ||
    request.headers.get("Authorization")
  ) {
    return setStateCookie(NextResponse.json({ url: githubUrl }));
  }

  // Direct browser navigation fallback
  return setStateCookie(NextResponse.redirect(githubUrl));
}
