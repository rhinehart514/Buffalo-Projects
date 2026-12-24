import type { UpdateRequest } from "firebase-admin/auth";
import { z } from "zod";

import {
  providerAccountPorts,
  signInWithProvider,
  userWithEmail,
} from "@/builders/providerSignIn";
import { readLegacyBuilderWebUrl } from "@/domain/builderUrlSafety";
import { oauthRequest } from "@/lib/http/oauthConnection";
import { oauthSiteUrl } from "@/lib/siteOrigin";
import { adminAuth } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

export const LINKEDIN_STATE_COOKIE = "linkedin_oauth_state";

export function linkedinRedirectUri(): string {
  return `${oauthSiteUrl()}/api/auth/linkedin/callback`;
}

/** Why a LinkedIn sign-in stopped; each maps to `/signin?error=linkedin_<reason>`. */
export class LinkedInSignInRefused extends Error {
  constructor(
    readonly reason:
      | "token_failed"
      | "profile_failed"
      | "unverified_email"
      | "email_exists"
      | "failed",
  ) {
    super(`LinkedIn sign-in refused: ${reason}`);
    this.name = "LinkedInSignInRefused";
  }
}

export interface LinkedInIdentity {
  sub: string;
  /** Trimmed and lowercased; LinkedIn says it is verified. */
  email: string;
  name: string | null;
  picture: string | null;
}

const tokenSchema = z.object({ access_token: z.string().min(1) });

const userInfoSchema = z.object({
  sub: z.string().min(1),
  email: z.string().trim().toLowerCase().min(1),
  email_verified: z.literal(true),
  name: z.string().nullish(),
  picture: z.string().nullish(),
});

/** Trade the code for LinkedIn's access token, then read who signed in. */
export async function readLinkedInIdentity(input: {
  code: string;
  clientId: string;
  clientSecret: string;
}): Promise<LinkedInIdentity> {
  const tokenResponse = await oauthRequest(
    "https://www.linkedin.com/oauth/v2/accessToken",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: input.code,
        redirect_uri: linkedinRedirectUri(),
        client_id: input.clientId,
        client_secret: input.clientSecret,
      }),
    },
  );
  if (!tokenResponse.ok) {
    logger.error("LinkedIn token exchange failed:", await tokenResponse.text());
    throw new LinkedInSignInRefused("token_failed");
  }
  const { access_token: accessToken } = tokenSchema.parse(
    await tokenResponse.json(),
  );

  const userInfoResponse = await oauthRequest(
    "https://api.linkedin.com/v2/userinfo",
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  if (!userInfoResponse.ok) {
    logger.error("LinkedIn userinfo failed:", await userInfoResponse.text());
    throw new LinkedInSignInRefused("profile_failed");
  }
  const profile = userInfoSchema.safeParse(await userInfoResponse.json());
  if (!profile.success) {
    throw new LinkedInSignInRefused("unverified_email");
  }
  return {
    sub: profile.data.sub,
    email: profile.data.email,
    name: profile.data.name || null,
    picture: profile.data.picture || null,
  };
}

/**
 * The LinkedIn door, after the profile read: the account and its token. A
 * matching address never opens an account by itself; an earlier LinkedIn
 * sign-in must have stored this same id on it. A new account gets its Builder
 * at /linkedin-complete, so none is made here.
 */
export async function completeLinkedInSignIn(
  identity: LinkedInIdentity,
): Promise<{ customToken: string }> {
  const ports = providerAccountPorts();
  let changes: UpdateRequest | null = null;
  const { customToken } = await signInWithProvider(
    {
      provider: "LinkedIn",
      binding: { field: "linkedinSub", id: identity.sub },
      onlyBoundAccounts: true,
      refuse: () => new LinkedInSignInRefused("failed"),
      findAccount: async () => {
        const user = await userWithEmail(ports.auth, identity.email);
        if (!user) {
          return null;
        }
        const stored = await ports.db.collection("users").doc(user.uid).get();
        if (stored.data()?.["linkedinSub"] !== identity.sub) {
          throw new LinkedInSignInRefused("email_exists");
        }
        if (identity.name && user.displayName !== identity.name) {
          changes = { displayName: identity.name };
        }
        if (identity.picture && user.photoURL !== identity.picture) {
          changes = { ...changes, photoURL: identity.picture };
        }
        return user.uid;
      },
      newUser: {
        email: identity.email,
        emailVerified: true,
        displayName: identity.name ?? undefined,
        photoURL: identity.picture ?? undefined,
      },
      beforeToken: async (uid, builder) => {
        if (changes) {
          await adminAuth.updateUser(uid, changes);
        }
        const avatarUrl = readLegacyBuilderWebUrl(
          identity.picture ?? undefined,
        );
        return avatarUrl && !builder?.["avatarUrl"] ? { avatarUrl } : null;
      },
    },
    ports,
  );
  return { customToken };
}
