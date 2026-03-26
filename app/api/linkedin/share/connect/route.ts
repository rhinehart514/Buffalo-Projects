import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";

/**
 * GET /api/linkedin/share/connect
 * Initiates LinkedIn OAuth flow with w_member_social scope for sharing.
 * Distinct from the sign-in flow — stores a separate share token.
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const clientId = process.env["LINKEDIN_CLIENT_ID"];
  if (!clientId) {
    return NextResponse.json(
      { error: "LinkedIn integration is not configured" },
      { status: 503 },
    );
  }

  const siteUrl =
    process.env["NEXT_PUBLIC_SITE_URL"] || "http://localhost:3000";
  const redirectUri = `${siteUrl}/api/linkedin/share/callback`;

  // State encodes uid, timestamp, and intent to distinguish from sign-in flow
  const state = Buffer.from(
    JSON.stringify({ uid: decoded.uid, ts: Date.now(), intent: "share" }),
  ).toString("base64url");

  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: "openid profile email w_member_social",
    state,
  });

  const linkedinUrl = `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`;

  // If called via fetch (AJAX), return URL as JSON so client can navigate
  const accept = request.headers.get("Accept") ?? "";
  if (
    accept.includes("application/json") ||
    request.headers.get("Authorization")
  ) {
    return NextResponse.json({ url: linkedinUrl });
  }

  // Direct browser navigation fallback
  return NextResponse.redirect(linkedinUrl);
}
