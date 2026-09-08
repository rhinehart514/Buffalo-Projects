import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { readLegacyBuilderWebUrl } from "@/domain/builderUrlSafety";
import {
  LINKEDIN_HANDOFF_COOKIE,
  linkedinHandoffCookieOptions,
} from "@/lib/linkedinHandoff";
import {
  LINKEDIN_RETURN_COOKIE,
  linkedinReturnCookieOptions,
  linkedinReturnPath,
} from "@/lib/linkedinReturnPath";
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

async function finalizeLinkedInSignIn(
  uid: string,
  linkedinSub: string,
  picture: string | undefined,
  authUpdates: { displayName?: string; photoURL?: string },
  createdFirebaseUser: boolean,
) {
  const linkedinPicture = readLegacyBuilderWebUrl(picture);
  const userRef = adminDb.collection("users").doc(uid);
  const builderRef = adminDb.collection("builders").doc(uid);
  const deletionRef = adminDb.collection("accountDeletionOperations").doc(uid);

  return adminDb.runTransaction(async (transaction) => {
    const [bindingSnap, builderSnap, deletionSnap] = await Promise.all([
      transaction.get(userRef),
      transaction.get(builderRef),
      transaction.get(deletionRef),
    ]);
    const binding = bindingSnap.data() as { linkedinSub?: unknown } | undefined;
    if (
      (!createdFirebaseUser &&
        (!bindingSnap.exists || binding?.linkedinSub !== linkedinSub)) ||
      (createdFirebaseUser &&
        binding?.linkedinSub !== undefined &&
        binding.linkedinSub !== linkedinSub)
    ) {
      throw new Error("LinkedIn provider binding changed during callback");
    }

    // Existing accounts must still own an active Builder at the final write
    // boundary. A newly created Auth user is the one legitimate exception: its
    // Builder is created by onboarding after this handoff.
    if (
      deletionSnap.exists ||
      (!builderSnap.exists && !createdFirebaseUser) ||
      (builderSnap.exists && isBuilderAccountDisabled(builderSnap.data() ?? {}))
    ) {
      throw new Error("Builder is not available for LinkedIn sign-in");
    }

    // These Auth calls happen before the Firestore transaction commits. If
    // deletion marks the Builder while either call is in flight, Firestore
    // retries and observes the revoked lifecycle state; no token is handed off.
    if (Object.keys(authUpdates).length > 0) {
      await adminAuth.updateUser(uid, authUpdates);
    }
    const currentAuthUser = await adminAuth.getUser(uid);
    if (currentAuthUser.disabled) {
      throw new Error("Firebase Auth user is disabled");
    }
    const customToken = await adminAuth.createCustomToken(uid);

    if (createdFirebaseUser) {
      transaction.set(userRef, { linkedinSub }, { merge: true });
    } else {
      transaction.update(userRef, { linkedinSub });
    }
    const builder = builderSnap.data() as { avatarUrl?: unknown } | undefined;
    if (builderSnap.exists && linkedinPicture && !builder?.avatarUrl) {
      transaction.update(builderRef, { avatarUrl: linkedinPicture });
    }

    return customToken;
  });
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
 *  6. Hand the token to the client through a short-lived HTTP-only cookie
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

    if (!profile.sub || !profile.email || profile.email_verified !== true) {
      return NextResponse.redirect(
        `${siteUrl}/signin?error=${encodeURIComponent("LinkedIn account must provide a verified email address")}`,
      );
    }

    const normalizedEmail = profile.email.trim().toLowerCase();
    if (!normalizedEmail) {
      return NextResponse.redirect(
        `${siteUrl}/signin?error=${encodeURIComponent("LinkedIn account must provide a verified email address")}`,
      );
    }

    // ── 4. Find or create Firebase user ───────────────────────────────
    let firebaseUser;
    let createdFirebaseUser = false;
    const authUpdates: { displayName?: string; photoURL?: string } = {};
    try {
      // Try to find existing user by email
      firebaseUser = await adminAuth.getUserByEmail(normalizedEmail);

      // Never silently merge a LinkedIn identity into an unrelated existing
      // Firebase account merely because the email strings match. A prior
      // LinkedIn sign-in must have recorded this exact provider subject on the
      // account before the callback may reuse it.
      const existingProfile = await adminDb
        .collection("users")
        .doc(firebaseUser.uid)
        .get();
      const existingProfileData = existingProfile.data() as
        | { linkedinSub?: unknown }
        | undefined;
      const existingLinkedInSub = existingProfileData?.["linkedinSub"];
      if (existingLinkedInSub !== profile.sub) {
        return NextResponse.redirect(
          `${siteUrl}/signin?error=${encodeURIComponent("This email is already registered. Sign in with your existing method before connecting LinkedIn.")}`,
        );
      }

      // Update display name and photo if they've changed on LinkedIn
      if (profile.name && firebaseUser.displayName !== profile.name) {
        authUpdates.displayName = profile.name;
      }
      if (profile.picture && firebaseUser.photoURL !== profile.picture) {
        authUpdates.photoURL = profile.picture;
      }
    } catch (err) {
      const errorCode =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code: unknown }).code)
          : "";
      if (errorCode !== "auth/user-not-found") {
        throw err;
      }

      // User doesn't exist — create one. The provider has already supplied an
      // explicit verified-email claim above, so never default this to true.
      firebaseUser = await adminAuth.createUser({
        email: normalizedEmail,
        emailVerified: true,
        displayName: profile.name || undefined,
        photoURL: profile.picture || undefined,
      });
      createdFirebaseUser = true;
    }

    // This row is only an authentication binding. Firebase Auth owns provider
    // name/email/photo; Builder owns the product profile after onboarding. The
    // binding, optional avatar update, and token mint share one final lifecycle
    // check so a stale callback cannot cross an account-deletion transition.
    let customToken: string;
    try {
      customToken = await finalizeLinkedInSignIn(
        firebaseUser.uid,
        profile.sub,
        profile.picture,
        authUpdates,
        createdFirebaseUser,
      );
    } catch (bindingError) {
      if (createdFirebaseUser) {
        await adminAuth.deleteUser(firebaseUser.uid).catch((cleanupError) => {
          logger.error("Failed to remove unbound LinkedIn Auth user", {
            bindingError,
            cleanupError: cleanupError as unknown,
          });
        });
      }
      throw bindingError;
    }

    // The token was minted inside the lifecycle transaction above.

    // ── 6. Redirect without putting credentials in the URL ───────────
    const completionUrl = new URL("/linkedin-complete", siteUrl);
    const returnTo = linkedinReturnPath(
      request.cookies.get(LINKEDIN_RETURN_COOKIE)?.value,
      state,
    );
    if (returnTo) {
      completionUrl.searchParams.set("redirect", returnTo);
    }
    const response = NextResponse.redirect(completionUrl);
    response.cookies.set(
      LINKEDIN_RETURN_COOKIE,
      "",
      linkedinReturnCookieOptions(0),
    );
    response.headers.set("Cache-Control", "no-store");
    response.cookies.set(
      LINKEDIN_HANDOFF_COOKIE,
      customToken,
      linkedinHandoffCookieOptions(60),
    );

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
