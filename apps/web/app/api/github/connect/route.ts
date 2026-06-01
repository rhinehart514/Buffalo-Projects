import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";

/**
 * GET /api/github/connect
 * Initiates GitHub OAuth flow. Redirects the user to GitHub's authorization page.
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const clientId = process.env["GITHUB_CLIENT_ID"];
  if (!clientId) {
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
  const returnTo =
    requestedReturn &&
    requestedReturn.startsWith("/") &&
    !requestedReturn.startsWith("//")
      ? requestedReturn
      : undefined;

  const state = Buffer.from(
    JSON.stringify({ uid: decoded.uid, ts: Date.now(), returnTo }),
  ).toString("base64url");

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: "read:user repo",
    state,
  });

  const githubUrl = `https://github.com/login/oauth/authorize?${params.toString()}`;

  // If called via fetch (AJAX), return URL as JSON so client can navigate
  const accept = request.headers.get("Accept") ?? "";
  if (
    accept.includes("application/json") ||
    request.headers.get("Authorization")
  ) {
    return NextResponse.json({ url: githubUrl });
  }

  // Direct browser navigation fallback
  return NextResponse.redirect(githubUrl);
}
