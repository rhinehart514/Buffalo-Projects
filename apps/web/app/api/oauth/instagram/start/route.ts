import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { issueOAuthState } from "@/lib/oauthState";
import { getSiteUrl } from "@/utils/env";

const SCOPES = [
  "instagram_basic",
  "instagram_manage_insights",
  "pages_show_list",
  "pages_read_engagement",
];

/**
 * GET /api/oauth/instagram/start
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json(
      { error: "Unauthorized", code: "AUTH_REQUIRED" },
      { status: 401 },
    );
  }
  const appId = process.env["META_APP_ID"];
  if (!appId) {
    return NextResponse.json(
      {
        error: "Instagram OAuth not configured",
        code: "INSTAGRAM_NOT_CONFIGURED",
      },
      { status: 500 },
    );
  }
  const state = issueOAuthState(decoded.uid, "instagram");
  const redirectUri = `${getSiteUrl()}/api/oauth/instagram/callback`;
  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: redirectUri,
    scope: SCOPES.join(","),
    response_type: "code",
    state,
  });
  const url = `https://www.facebook.com/v20.0/dialog/oauth?${params.toString()}`;
  if (request.headers.get("accept")?.includes("application/json")) {
    return NextResponse.json({ url });
  }
  return NextResponse.redirect(url);
}
