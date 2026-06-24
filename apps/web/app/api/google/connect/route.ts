import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_MAX_AGE_MS,
  signOAuthState,
} from "@/lib/oauthState";
import {
  clearCalendarCredentials,
  getCalendarCredentials,
} from "@/services/calendarService";

/**
 * GET /api/google/connect
 * Initiates Google Calendar OAuth. Mirrors /api/github/connect: signs the
 * uid + return path into `state`, redirects to Google's consent screen.
 *
 * We request `calendar.events.readonly` (read recent events to draft work)
 * with `access_type=offline` + `prompt=consent` so Google returns a refresh
 * token the daily poll can use.
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Status read for the settings card: report whether Calendar is connected.
  if (new URL(request.url).searchParams.get("action") === "status") {
    const creds = await getCalendarCredentials(decoded.uid);
    return NextResponse.json({
      connected: Boolean(creds),
      email: creds?.googleCalendarEmail ?? null,
      configured: Boolean(process.env["GOOGLE_CLIENT_ID"]),
    });
  }

  const clientId = process.env["GOOGLE_CLIENT_ID"];
  if (!clientId || !process.env["OAUTH_STATE_SECRET"]) {
    return NextResponse.json(
      { error: "Google OAuth not configured" },
      { status: 503 },
    );
  }

  const redirectUri =
    process.env["GOOGLE_REDIRECT_URI"] ||
    `${process.env["NEXT_PUBLIC_SITE_URL"] || "http://localhost:3000"}/api/google/callback`;

  // Only same-origin relative return paths — never an absolute or
  // protocol-relative URL — so the callback can't be an open redirect.
  const requestedReturn = new URL(request.url).searchParams.get("returnTo");
  const returnTo =
    requestedReturn &&
    requestedReturn.startsWith("/") &&
    !requestedReturn.startsWith("//")
      ? requestedReturn
      : undefined;

  const { state, nonce } = signOAuthState({
    uid: decoded.uid,
    ...(returnTo ? { returnTo } : {}),
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/calendar.events.readonly",
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });

  const googleUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;

  const setStateCookie = (response: NextResponse): NextResponse => {
    response.cookies.set(OAUTH_STATE_COOKIE.google, nonce, {
      path: "/",
      maxAge: OAUTH_STATE_MAX_AGE_MS / 1000,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
    });
    return response;
  };

  const accept = request.headers.get("Accept") ?? "";
  if (
    accept.includes("application/json") ||
    request.headers.get("Authorization")
  ) {
    return setStateCookie(NextResponse.json({ url: googleUrl }));
  }
  return setStateCookie(NextResponse.redirect(googleUrl));
}

/**
 * DELETE /api/google/connect
 * Disconnect Google Calendar: clears the stored refresh token + metadata.
 */
export async function DELETE(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await clearCalendarCredentials(decoded.uid);
  return NextResponse.json({ ok: true });
}
