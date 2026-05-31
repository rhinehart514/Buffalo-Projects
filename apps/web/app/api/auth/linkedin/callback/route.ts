import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/**
 * LinkedIn OpenID Connect userinfo response shape.
 */
interface LinkedInUserInfo {
  sub: string;
  name?: string;
  given_name?: string;
  family_name?: string;
  picture?: string;
  email?: string;
  email_verified?: boolean;
  locale?: string;
}

async function syncLinkedInPictureToBuilder(
  uid: string,
  picture: string | undefined,
) {
  const linkedinPicture = picture?.trim();
  if (!linkedinPicture) {
    return;
  }

  const builderRef = adminDb.collection("builders").doc(uid);
  const builderSnap = await builderRef.get();
  if (!builderSnap.exists) {
    return;
  }

  const builder = builderSnap.data() as { avatarUrl?: string | null };
  if (!builder.avatarUrl) {
    await builderRef.set({ avatarUrl: linkedinPicture }, { merge: true });
  }
}

/**
 * GET /api/auth/linkedin/callback — LinkedIn OAuth callback handler.
 *
 * Flow:
 *  1. Verify CSRF state token
 *  2. Exchange authorization code for access token
 *  3. Fetch user profile from LinkedIn userinfo endpoint
 *  4. Find or create Firebase Auth user + Firestore profile
 *  5. Generate Firebase custom token
 *  6. Redirect to client page that completes sign-in
 */
export async function GET(request: NextRequest) {
  const siteUrl =
    process.env["NEXT_PUBLIC_SITE_URL"] || "http://localhost:3000";

  try {
    const { searchParams } = request.nextUrl;
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const error = searchParams.get("error");

    // LinkedIn returned an error (user denied, etc.)
    if (error) {
      const description =
        searchParams.get("error_description") || "LinkedIn sign-in was denied";
      return NextResponse.redirect(
        `${siteUrl}/signin?error=${encodeURIComponent(description)}`,
      );
    }

    if (!code || !state) {
      return NextResponse.redirect(
        `${siteUrl}/signin?error=${encodeURIComponent("Missing authorization code")}`,
      );
    }

    // ── 1. Verify CSRF state ──────────────────────────────────────────
    const storedState = request.cookies.get("linkedin_oauth_state")?.value;
    if (!storedState || storedState !== state) {
      return NextResponse.redirect(
        `${siteUrl}/signin?error=${encodeURIComponent("Invalid state parameter. Please try again.")}`,
      );
    }

    // ── 2. Exchange code for access token ─────────────────────────────
    const redirectUri = `${siteUrl}/api/auth/linkedin/callback`;
    const tokenResponse = await fetch(
      "https://www.linkedin.com/oauth/v2/accessToken",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: redirectUri,
          client_id: process.env["LINKEDIN_CLIENT_ID"]!,
          client_secret: process.env["LINKEDIN_CLIENT_SECRET"]!,
        }),
      },
    );

    if (!tokenResponse.ok) {
      const err = await tokenResponse.text();
      logger.error("LinkedIn token exchange failed:", err);
      return NextResponse.redirect(
        `${siteUrl}/signin?error=${encodeURIComponent("Failed to authenticate with LinkedIn")}`,
      );
    }

    const tokenData = (await tokenResponse.json()) as {
      access_token: string;
      expires_in: number;
    };

    // ── 3. Fetch user profile ─────────────────────────────────────────
    const userInfoResponse = await fetch(
      "https://api.linkedin.com/v2/userinfo",
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      },
    );

    if (!userInfoResponse.ok) {
      logger.error("LinkedIn userinfo failed:", await userInfoResponse.text());
      return NextResponse.redirect(
        `${siteUrl}/signin?error=${encodeURIComponent("Failed to get LinkedIn profile")}`,
      );
    }

    const profile = (await userInfoResponse.json()) as LinkedInUserInfo;

    if (!profile.email) {
      return NextResponse.redirect(
        `${siteUrl}/signin?error=${encodeURIComponent("LinkedIn account has no email address")}`,
      );
    }

    // ── 4. Find or create Firebase user ───────────────────────────────
    let firebaseUser;
    try {
      // Try to find existing user by email
      firebaseUser = await adminAuth.getUserByEmail(profile.email);

      // Update display name and photo if they've changed on LinkedIn
      const updates: { displayName?: string; photoURL?: string } = {};
      if (profile.name && firebaseUser.displayName !== profile.name) {
        updates.displayName = profile.name;
      }
      if (profile.picture && firebaseUser.photoURL !== profile.picture) {
        updates.photoURL = profile.picture;
      }
      if (Object.keys(updates).length > 0) {
        await adminAuth.updateUser(firebaseUser.uid, updates);
      }
    } catch (_err) {
      // User doesn't exist — create one
      firebaseUser = await adminAuth.createUser({
        email: profile.email,
        emailVerified: profile.email_verified ?? true,
        displayName: profile.name || undefined,
        photoURL: profile.picture || undefined,
      });

      // Create Firestore user profile (mirrors signup flow)
      await adminDb
        .collection("users")
        .doc(firebaseUser.uid)
        .set(
          {
            email: profile.email,
            displayName: profile.name || "",
            firstName: profile.given_name || "",
            lastName: profile.family_name || "",
            photoURL: profile.picture || null,
            linkedinSub: profile.sub,
            theme: "dark",
            notificationsEnabled: true,
            isMentor: false,
            emailNotifications: true,
            onboardingCompleted: false,
            subscriptionTier: "free",
            subscriptionStatus: "active",
            areasOfInterest: [],
            createdAt: new Date(),
            lastLoginAt: new Date(),
          },
          { merge: true },
        );
    }

    // Always update LinkedIn-specific data in Firestore
    await adminDb
      .collection("users")
      .doc(firebaseUser.uid)
      .set(
        {
          linkedinSub: profile.sub,
          linkedinPicture: profile.picture || null,
          lastLoginAt: new Date(),
        },
        { merge: true },
      );

    await syncLinkedInPictureToBuilder(firebaseUser.uid, profile.picture);

    // ── 5. Generate Firebase custom token ─────────────────────────────
    const customToken = await adminAuth.createCustomToken(firebaseUser.uid);

    // ── 6. Redirect to client with token ──────────────────────────────
    const response = NextResponse.redirect(
      `${siteUrl}/linkedin-complete?token=${encodeURIComponent(customToken)}`,
    );

    // Set session cookie immediately (for middleware)
    response.cookies.set("buffalo-auth", "1", {
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
    });

    // Clear the CSRF cookie
    response.cookies.set("linkedin_oauth_state", "", {
      path: "/",
      maxAge: 0,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
    });

    return response;
  } catch (err) {
    logger.error("LinkedIn OAuth error:", err);
    return NextResponse.redirect(
      `${siteUrl}/signin?error=${encodeURIComponent("Something went wrong. Please try again.")}`,
    );
  }
}
