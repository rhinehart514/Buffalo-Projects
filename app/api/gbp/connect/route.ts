import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";

/**
 * GET /api/gbp/connect
 * Initiates Google Business Profile OAuth flow.
 * Redirects the user to Google's authorization page.
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const clientId = process.env["GBP_CLIENT_ID"];
  if (!clientId) {
    return NextResponse.json(
      { error: "Google Business Profile OAuth not configured" },
      { status: 503 },
    );
  }

  const redirectUri =
    process.env["GBP_REDIRECT_URI"] ||
    `${process.env["NEXT_PUBLIC_SITE_URL"] || "http://localhost:3000"}/api/gbp/callback`;

  const state = Buffer.from(
    JSON.stringify({ uid: decoded.uid, ts: Date.now() }),
  ).toString("base64url");

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: "https://www.googleapis.com/auth/business.manage",
    state,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
  });

  const googleUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;

  // If called via fetch (AJAX), return URL as JSON so client can navigate
  const accept = request.headers.get("Accept") ?? "";
  if (
    accept.includes("application/json") ||
    request.headers.get("Authorization")
  ) {
    return NextResponse.json({ url: googleUrl });
  }

  // Direct browser navigation fallback
  return NextResponse.redirect(googleUrl);
}
