import { NextResponse } from "next/server";

import { encryptToken } from "@/lib/tokenEncryption";
import { updateBuilder } from "@/services/acceleratorService";

/**
 * GET /api/linkedin/share/callback
 * LinkedIn OAuth callback for the sharing flow.
 * Validates state (intent === "share"), exchanges code for token,
 * encrypts and stores as linkedinShareToken on the builder doc.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");
  const siteUrl =
    process.env["NEXT_PUBLIC_SITE_URL"] || "http://localhost:3000";

  // LinkedIn returned an error (user denied, etc.)
  if (error) {
    const description =
      url.searchParams.get("error_description") ||
      "LinkedIn sharing was denied";
    return NextResponse.redirect(
      `${siteUrl}/dashboard?linkedin_share=error&reason=${encodeURIComponent(description)}`,
    );
  }

  if (!code || !state) {
    return NextResponse.redirect(
      `${siteUrl}/dashboard?linkedin_share=error&reason=missing_params`,
    );
  }

  // ── Validate state ────────────────────────────────────────────────

  let uid: string;
  try {
    const decoded = JSON.parse(
      Buffer.from(state, "base64url").toString("utf8"),
    ) as { uid: string; ts: number; intent: string };

    if (decoded.intent !== "share") {
      return NextResponse.redirect(
        `${siteUrl}/dashboard?linkedin_share=error&reason=invalid_intent`,
      );
    }

    // Expire after 10 minutes
    if (Date.now() - decoded.ts > 10 * 60 * 1000) {
      return NextResponse.redirect(
        `${siteUrl}/dashboard?linkedin_share=error&reason=expired`,
      );
    }

    uid = decoded.uid;
  } catch (err) {
    console.error("Failed to decode LinkedIn share OAuth state:", err);
    return NextResponse.redirect(
      `${siteUrl}/dashboard?linkedin_share=error&reason=invalid_state`,
    );
  }

  // ── Exchange code for access token ────────────────────────────────

  const clientId = process.env["LINKEDIN_CLIENT_ID"];
  const clientSecret = process.env["LINKEDIN_CLIENT_SECRET"];
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      `${siteUrl}/dashboard?linkedin_share=error&reason=not_configured`,
    );
  }

  const redirectUri = `${siteUrl}/api/linkedin/share/callback`;

  let accessToken: string;
  try {
    const tokenRes = await fetch(
      "https://www.linkedin.com/oauth/v2/accessToken",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: redirectUri,
          client_id: clientId,
          client_secret: clientSecret,
        }),
      },
    );

    if (!tokenRes.ok) {
      const err = await tokenRes.text();
      console.error("LinkedIn share token exchange failed:", err);
      return NextResponse.redirect(
        `${siteUrl}/dashboard?linkedin_share=error&reason=token_failed`,
      );
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return NextResponse.redirect(
        `${siteUrl}/dashboard?linkedin_share=error&reason=no_token`,
      );
    }
    accessToken = tokenData.access_token;
  } catch (err) {
    console.error("Failed to exchange LinkedIn share token:", err);
    return NextResponse.redirect(
      `${siteUrl}/dashboard?linkedin_share=error&reason=token_error`,
    );
  }

  // ── Encrypt and store token ───────────────────────────────────────

  try {
    await updateBuilder(uid, {
      linkedinShareToken: encryptToken(accessToken),
    } as Record<string, unknown>);
  } catch (err) {
    console.error("Failed to store LinkedIn share token:", err);
    return NextResponse.redirect(
      `${siteUrl}/dashboard?linkedin_share=error&reason=store_failed`,
    );
  }

  return NextResponse.redirect(`${siteUrl}/dashboard?linkedin_share=connected`);
}
